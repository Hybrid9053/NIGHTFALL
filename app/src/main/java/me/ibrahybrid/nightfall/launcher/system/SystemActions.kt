package me.ibrahybrid.nightfall.launcher.system

import android.app.AlarmManager
import android.app.SearchManager
import android.app.role.RoleManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.UserHandle
import android.provider.AlarmClock
import android.provider.CalendarContract
import android.provider.Settings
import android.util.Log
import android.widget.Toast

/** Everything that hands off to Android itself. Nothing here changes a system setting on its own. */
object SystemActions {

    private const val TAG = "NightfallSystem"

    /** True when the user has chosen NIGHTFALL as the default Home app. */
    fun isDefaultHome(context: Context): Boolean =
        runCatching { context.getSystemService(RoleManager::class.java).isRoleHeld(RoleManager.ROLE_HOME) }.getOrDefault(false)

    /** Label of the current default Home app, or null if Android will ask. */
    fun currentHomeLabel(context: Context): String? {
        val pm = context.packageManager
        val ri = pm.resolveActivity(homeIntent(), PackageManager.MATCH_DEFAULT_ONLY) ?: return null
        if (ri.activityInfo.packageName == "android") return null // chooser: no default yet
        return ri.loadLabel(pm).toString()
    }

    /** All installed Home apps (One UI Home, NIGHTFALL, ...). */
    fun homeApps(context: Context): List<Pair<String, String>> {
        val pm = context.packageManager
        return pm.queryIntentActivities(homeIntent(), PackageManager.MATCH_ALL)
            // Skip the chooser and Android's invisible boot-time fallback home (Settings' FallbackHome).
            .filter { it.activityInfo.packageName != "android" && it.activityInfo.name?.endsWith("FallbackHome") != true }
            .map { it.loadLabel(pm).toString().trim() to it.activityInfo.packageName }
            .filter { it.first.isNotEmpty() }
            .distinctBy { it.second }
    }

    fun homeIntent() = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)

    /**
     * Opens Android's own "Default Home app" screen. The user picks; NIGHTFALL never
     * changes the default by itself.
     */
    fun openDefaultHomeSettings(context: Context) {
        val candidates = listOf(
            Intent(Settings.ACTION_HOME_SETTINGS),
            Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS),
            Intent(Settings.ACTION_SETTINGS),
        )
        for (i in candidates) if (start(context, i, quiet = true)) return
    }

    fun openWallpaperPicker(context: Context) {
        val chooser = Intent.createChooser(Intent(Intent.ACTION_SET_WALLPAPER), "Choose wallpaper")
        start(context, chooser)
    }

    /**
     * Pulls down the notification shade. Android has no public API for this; NIGHTFALL uses the
     * same StatusBarManager call other launchers use, guarded so it simply does nothing if a
     * future Android version blocks it.
     */
    fun expandNotifications(context: Context): Boolean = try {
        @Suppress("WrongConstant")
        val sbm = context.getSystemService("statusbar")
        Class.forName("android.app.StatusBarManager").getMethod("expandNotificationsPanel").invoke(sbm)
        true
    } catch (e: Throwable) {
        Log.w(TAG, "expandNotificationsPanel unavailable", e)
        false
    }

    fun uninstall(context: Context, pkg: String, user: UserHandle) {
        val i = Intent(Intent.ACTION_DELETE, Uri.fromParts("package", pkg, null))
            .putExtra("android.intent.extra.USER", user)
            .putExtra(Intent.EXTRA_RETURN_RESULT, false)
        start(context, i)
    }

    fun webSearch(context: Context, query: String) {
        if (!start(context, Intent(Intent.ACTION_WEB_SEARCH).putExtra(SearchManager.QUERY, query), quiet = true)) {
            start(context, Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=" + Uri.encode(query))))
        }
    }

    fun playStoreSearch(context: Context, query: String) =
        start(context, Intent(Intent.ACTION_VIEW, Uri.parse("market://search?q=" + Uri.encode(query) + "&c=apps")))

    fun playStorePage(context: Context, pkg: String) {
        if (!start(context, Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg")), quiet = true)) {
            start(context, Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$pkg")))
        }
    }

    fun openClock(context: Context) = start(context, Intent(AlarmClock.ACTION_SHOW_ALARMS))

    fun openCalendar(context: Context, millis: Long = System.currentTimeMillis()) {
        val uri = CalendarContract.CONTENT_URI.buildUpon().appendPath("time").appendPath(millis.toString()).build()
        start(context, Intent(Intent.ACTION_VIEW, uri))
    }

    fun openEvent(context: Context, eventId: Long, begin: Long, end: Long) {
        val i = Intent(Intent.ACTION_VIEW, android.content.ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, eventId))
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, begin)
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end)
        start(context, i)
    }

    fun openBatterySettings(context: Context) {
        if (!start(context, Intent(Intent.ACTION_POWER_USAGE_SUMMARY), quiet = true)) start(context, Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS))
    }

    fun openDeveloperOptions(context: Context) {
        if (!start(context, Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS), quiet = true)) {
            Toast.makeText(context, "Developer options are not enabled on this phone", Toast.LENGTH_SHORT).show()
        }
    }

    /** The NIGHTFALL assistant (chat, memory, tasks), which lives in this same app. */
    fun openAssistant(context: Context) = start(
        context,
        Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            .setClassName(context.packageName, "me.ibrahybrid.nightfall.MainActivity")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    )

    fun nextAlarm(context: Context): Long? =
        context.getSystemService(AlarmManager::class.java)?.nextAlarmClock?.triggerTime

    fun openApp(context: Context, component: ComponentName) =
        start(context, Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(component))

    fun start(context: Context, intent: Intent, quiet: Boolean = false): Boolean = try {
        if (context !is android.app.Activity) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        true
    } catch (e: ActivityNotFoundException) {
        if (!quiet) Toast.makeText(context, "No app available for this action", Toast.LENGTH_SHORT).show()
        false
    } catch (e: SecurityException) {
        if (!quiet) Toast.makeText(context, "Android blocked this action", Toast.LENGTH_SHORT).show()
        false
    }
}
