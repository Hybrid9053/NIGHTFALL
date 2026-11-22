package me.ibrahybrid.nightfall.launcher.apps

import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.content.pm.LauncherActivityInfo
import android.content.pm.LauncherApps
import android.content.pm.ShortcutInfo
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Process
import android.os.UserHandle
import android.os.UserManager
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.launcher.data.AppKey
import java.text.Collator

/** A launchable app as shown in the drawer. */
data class AppEntry(
    val key: AppKey,
    val label: String,
    val component: ComponentName,
    val user: UserHandle,
    val profile: Profile,
    val isSystem: Boolean,
    val info: LauncherActivityInfo,
)

enum class Profile(val title: String) { PERSONAL("Personal"), WORK("Work"), PRIVATE("Private") }

/**
 * Lists launchable apps for every profile the launcher may see (owner, work profile,
 * Android 15 private space) through LauncherApps, the official launcher API.
 */
class AppRepository(private val context: Context, private val scope: CoroutineScope) {

    private val launcherApps = context.getSystemService(LauncherApps::class.java)
    private val userManager = context.getSystemService(UserManager::class.java)
    private val myUser = Process.myUserHandle()

    private val _apps = MutableStateFlow<List<AppEntry>>(emptyList())
    val apps: StateFlow<List<AppEntry>> = _apps
    @Volatile private var byKey: Map<String, AppEntry> = emptyMap()

    /** (package, user serial) of apps that were uninstalled, so the layout can drop them. */
    private val _removed = MutableSharedFlow<Pair<String, Long>>(extraBufferCapacity = 16)
    val removed: SharedFlow<Pair<String, Long>> = _removed

    private var refreshJob: Job? = null

    init {
        launcherApps.registerCallback(object : LauncherApps.Callback() {
            override fun onPackageRemoved(packageName: String, user: UserHandle) {
                _removed.tryEmit(packageName to serial(user)); refresh()
            }
            override fun onPackageAdded(packageName: String, user: UserHandle) = refresh()
            override fun onPackageChanged(packageName: String, user: UserHandle) = refresh()
            override fun onPackagesAvailable(packageNames: Array<out String>, user: UserHandle, replacing: Boolean) = refresh()
            override fun onPackagesUnavailable(packageNames: Array<out String>, user: UserHandle, replacing: Boolean) = refresh()
            override fun onPackagesSuspended(packageNames: Array<out String>, user: UserHandle) = refresh()
            override fun onPackagesUnsuspended(packageNames: Array<out String>, user: UserHandle) = refresh()
        }, Handler(Looper.getMainLooper()))

        // Work profile switched on/off, added or removed; language changed (labels).
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_MANAGED_PROFILE_AVAILABLE)
            addAction(Intent.ACTION_MANAGED_PROFILE_UNAVAILABLE)
            addAction(Intent.ACTION_MANAGED_PROFILE_ADDED)
            addAction(Intent.ACTION_MANAGED_PROFILE_REMOVED)
            addAction(Intent.ACTION_PROFILE_AVAILABLE)
            addAction(Intent.ACTION_PROFILE_UNAVAILABLE)
            addAction(Intent.ACTION_LOCALE_CHANGED)
        }
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) = refresh()
        }
        // These are protected system broadcasts; the export flag only exists (and is required) on Android 13+.
        if (Build.VERSION.SDK_INT >= 33) context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
        else context.registerReceiver(receiver, filter)
        refresh()
    }

    fun refresh() {
        refreshJob?.cancel()
        refreshJob = scope.launch(Dispatchers.IO) {
            delay(150) // coalesce bursts of package events
            load()
        }
    }

    private fun load() {
        val collator = Collator.getInstance().apply { strength = Collator.PRIMARY }
        val result = ArrayList<AppEntry>()
        for (user in profiles()) {
            val list = try { launcherApps.getActivityList(null, user) } catch (e: Exception) {
                Log.w(TAG, "cannot list apps for $user", e); continue
            }
            val profile = profileOf(user)
            val serial = serial(user)
            for (info in list) {
                val cn = info.componentName
                val appInfo = info.applicationInfo
                result += AppEntry(
                    key = AppKey(cn.packageName, cn.className, serial),
                    label = info.label?.toString()?.trim().orEmpty().ifEmpty { cn.packageName },
                    component = cn, user = user, profile = profile,
                    isSystem = (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0 &&
                        (appInfo.flags and ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0,
                    info = info,
                )
            }
        }
        result.sortWith { a, b -> collator.compare(a.label, b.label) }
        byKey = result.associateBy { it.key.id }
        _apps.value = result
    }

    fun profiles(): List<UserHandle> = try { launcherApps.profiles } catch (_: Exception) { listOf(myUser) }

    fun profileOf(user: UserHandle): Profile {
        if (user == myUser) return Profile.PERSONAL
        if (Build.VERSION.SDK_INT >= 35) {
            val type = runCatching { launcherApps.getLauncherUserInfo(user)?.userType }.getOrNull()
            if (type == UserManager.USER_TYPE_PROFILE_PRIVATE) return Profile.PRIVATE
        }
        return Profile.WORK
    }

    fun isQuiet(user: UserHandle): Boolean = user != myUser && runCatching { userManager.isQuietModeEnabled(user) }.getOrDefault(false)

    fun serial(user: UserHandle): Long = userManager.getSerialNumberForUser(user)
    fun userFor(serial: Long): UserHandle? = userManager.getUserForSerialNumber(serial)
    val mySerial: Long get() = serial(myUser)

    fun find(key: AppKey): AppEntry? = byKey[key.id]

    /** Launches an app through LauncherApps (works for work-profile apps too). */
    fun launch(key: AppKey, bounds: Rect?, options: Bundle?): Boolean {
        val user = userFor(key.user) ?: return false
        return try {
            launcherApps.startMainActivity(ComponentName(key.pkg, key.cls), user, bounds, options)
            true
        } catch (e: Exception) {
            Log.w(TAG, "launch failed for ${key.id}", e)
            false
        }
    }

    fun openAppInfo(key: AppKey, bounds: Rect?) {
        val user = userFor(key.user) ?: return
        runCatching { launcherApps.startAppDetailsActivity(ComponentName(key.pkg, key.cls), user, bounds, null) }
    }

    /** App shortcuts (long-press actions) need NIGHTFALL to be the default Home app; Android enforces this. */
    val canReadShortcuts: Boolean get() = runCatching { launcherApps.hasShortcutHostPermission() }.getOrDefault(false)

    fun shortcuts(entry: AppEntry): List<ShortcutInfo> {
        if (!canReadShortcuts) return emptyList()
        val q = LauncherApps.ShortcutQuery()
            .setPackage(entry.key.pkg)
            .setActivity(entry.component)
            .setQueryFlags(
                LauncherApps.ShortcutQuery.FLAG_MATCH_DYNAMIC or
                    LauncherApps.ShortcutQuery.FLAG_MATCH_MANIFEST or
                    LauncherApps.ShortcutQuery.FLAG_MATCH_PINNED,
            )
        return runCatching { launcherApps.getShortcuts(q, entry.user).orEmpty() }.getOrDefault(emptyList())
            .filter { it.isEnabled && (it.isDynamic || it.isDeclaredInManifest) }
            .sortedWith(compareBy({ !it.isDeclaredInManifest }, { it.rank }))
            .take(4)
    }

    fun startShortcut(s: ShortcutInfo, bounds: Rect?): Boolean = runCatching {
        launcherApps.startShortcut(s, bounds, null); true
    }.getOrDefault(false)

    fun shortcutIcon(s: ShortcutInfo, density: Int) = runCatching { launcherApps.getShortcutIconDrawable(s, density) }.getOrNull()

    companion object { private const val TAG = "NightfallApps" }
}
