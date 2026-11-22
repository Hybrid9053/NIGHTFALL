package me.ibrahybrid.nightfall.launcher

import android.app.Application
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.MediaStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.NightfallApp
import me.ibrahybrid.nightfall.launcher.apps.AppEntry
import me.ibrahybrid.nightfall.launcher.apps.AppRepository
import me.ibrahybrid.nightfall.launcher.apps.IconProvider
import me.ibrahybrid.nightfall.launcher.apps.Profile
import me.ibrahybrid.nightfall.launcher.data.AppItem
import me.ibrahybrid.nightfall.launcher.data.BuiltIn
import me.ibrahybrid.nightfall.launcher.data.BuiltInItem
import me.ibrahybrid.nightfall.launcher.data.FolderItem
import me.ibrahybrid.nightfall.launcher.data.HomeItem
import me.ibrahybrid.nightfall.launcher.data.LauncherConfig
import me.ibrahybrid.nightfall.launcher.data.LauncherStore
import me.ibrahybrid.nightfall.launcher.data.Layout
import me.ibrahybrid.nightfall.launcher.data.Placed
import me.ibrahybrid.nightfall.launcher.data.WidgetItem
import me.ibrahybrid.nightfall.launcher.system.Catalog
import me.ibrahybrid.nightfall.launcher.widgets.WidgetManager

/**
 * The home-screen half of NIGHTFALL. Created lazily by [NightfallApp] and only used by the
 * home-screen activities, which run in their own ":home" process: a crash in the assistant
 * never takes the home screen down, and vice versa.
 */
class LauncherApp(private val app: Application) {

    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    val store: LauncherStore = LauncherStore(app, scope)
    val apps: AppRepository = AppRepository(app, scope)
    val icons: IconProvider = IconProvider(app)
    val widgets: WidgetManager = WidgetManager(app)

    init {
        // First start: build a calm default layout from the apps that are actually installed.
        scope.launch {
            val list = apps.apps.first { it.isNotEmpty() }
            if (!store.value.initialized) store.update { DefaultLayout.build(app, it, list) }
        }
        // Uninstalled apps disappear from home, dock and folders.
        scope.launch {
            apps.removed.collect { (pkg, user) ->
                val before = store.value.widgetIds()
                store.update { Layout.removeApp(it, pkg, user, apps.mySerial) }
                // Free the ids of widgets that belonged to the removed app.
                (before - store.value.widgetIds()).forEach(widgets::delete)
            }
        }
    }

    fun onTrimMemory(level: Int) {
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_BACKGROUND) icons.clear()
    }
}

private fun LauncherConfig.widgetIds(): Set<Int> =
    (items.map { it.item } + dock).filterIsInstance<WidgetItem>().map { it.appWidgetId }.toSet()

val Context.launcher: LauncherApp get() = (applicationContext as NightfallApp).launcher

/** The first-run layout: clock on top, AI/notes/files row, the phone's own default apps in the dock. */
object DefaultLayout {

    fun build(context: Context, c: LauncherConfig, apps: List<AppEntry>): LauncherConfig {
        val personal = apps.filter { it.profile == Profile.PERSONAL }
        fun byPkg(pkg: String) = personal.firstOrNull { it.key.pkg == pkg }
        fun defaultFor(intent: Intent): AppEntry? {
            val pm = context.packageManager
            val ri = pm.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY)
            val pkg = ri?.activityInfo?.packageName?.takeIf { it != "android" }
                ?: pm.queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY).firstOrNull()?.activityInfo?.packageName
            return pkg?.let(::byPkg)
        }

        val dockApps = listOfNotNull(
            defaultFor(Intent(Intent.ACTION_DIAL)),
            defaultFor(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:"))),
            defaultFor(Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com"))),
            defaultFor(Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)),
        ).distinctBy { it.key.pkg }
        val slots = c.settings.dockSlots
        val dock: List<HomeItem?> = (dockApps.map { AppItem(Layout.newId(), it.key) } + List(slots) { null }).take(slots)
        val inDock = dockApps.map { it.key.pkg }.toSet()

        val cols = c.settings.columns
        val rows = c.settings.rows
        val items = ArrayList<Placed>()
        items += Placed(BuiltInItem(Layout.newId(), BuiltIn.CLOCK), 0, 0, 0, cols, 2)

        // One productivity row near the thumb: AI folder, notes, files, settings.
        val row = ArrayList<HomeItem>()
        // The NIGHTFALL assistant itself comes first.
        byPkg(context.packageName)?.let { row += AppItem(Layout.newId(), it.key) }
        val ai = Catalog.category("ai").apps.mapNotNull { byPkg(it.pkg) }
        when {
            ai.size >= 2 -> row += FolderItem(Layout.newId(), "AI", ai.map { it.key })
            ai.size == 1 -> row += AppItem(Layout.newId(), ai.first().key)
        }
        Catalog.category("notes").apps.firstNotNullOfOrNull { byPkg(it.pkg) }?.let { row += AppItem(Layout.newId(), it.key) }
        Catalog.category("files").apps.firstNotNullOfOrNull { byPkg(it.pkg) }?.let { row += AppItem(Layout.newId(), it.key) }
        personal.firstOrNull { it.key.pkg == "com.android.settings" && it.key.pkg !in inDock }?.let { row += AppItem(Layout.newId(), it.key) }
        row.take(cols).forEachIndexed { i, item -> items += Placed(item, 0, i, rows - 1) }

        return c.copy(initialized = true, pageCount = 1, items = items, dock = dock)
    }
}
