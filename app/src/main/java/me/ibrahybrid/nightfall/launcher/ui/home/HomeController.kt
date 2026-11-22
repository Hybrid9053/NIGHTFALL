package me.ibrahybrid.nightfall.launcher.ui.home

import android.app.ActivityOptions
import android.content.pm.ShortcutInfo
import android.graphics.Rect
import android.view.View
import android.widget.Toast
import androidx.compose.foundation.pager.PagerState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.flow.MutableSharedFlow
import me.ibrahybrid.nightfall.launcher.HomeActivity
import me.ibrahybrid.nightfall.launcher.apps.AppEntry
import me.ibrahybrid.nightfall.launcher.data.AnimationLevel
import me.ibrahybrid.nightfall.launcher.data.AppItem
import me.ibrahybrid.nightfall.launcher.data.AppKey
import me.ibrahybrid.nightfall.launcher.data.BuiltIn
import me.ibrahybrid.nightfall.launcher.data.BuiltInItem
import me.ibrahybrid.nightfall.launcher.data.FolderItem
import me.ibrahybrid.nightfall.launcher.data.GestureAction
import me.ibrahybrid.nightfall.launcher.data.HomeItem
import me.ibrahybrid.nightfall.launcher.data.Layout
import me.ibrahybrid.nightfall.launcher.data.WidgetItem
import me.ibrahybrid.nightfall.launcher.launcher
import me.ibrahybrid.nightfall.launcher.system.SystemActions

/** Cell size of the home grid, measured by the UI; used to size new widgets. */
data class GridMetrics(val cellWidthPx: Float, val cellHeightPx: Float, val cellWidth: Dp, val cellHeight: Dp)

/** UI state + actions of the home screen. Layout changes go through the store (persisted). */
class HomeController(val activity: HomeActivity) {

    val app = activity.launcher
    val store get() = app.store
    private val settings get() = store.value.settings

    var drawerOpen by mutableStateOf(false)
    var drawerSearchFocus by mutableStateOf(false)
    var openFolderId by mutableStateOf<String?>(null)
    var movingId by mutableStateOf<String?>(null)
    var menuId by mutableStateOf<String?>(null)          // home/dock item with its long-press menu open
    var homeMenuOpen by mutableStateOf(false)
    var widgetPickerOpen by mutableStateOf(false)
    var renameTarget by mutableStateOf<String?>(null)    // folder id or AppKey id
    var resizeTarget by mutableStateOf<String?>(null)
    var confirmRemovePage by mutableStateOf<Int?>(null)
    var agendaVersion by mutableIntStateOf(0)

    var pager: PagerState? = null
    var metrics = GridMetrics(200f, 200f, 90.dp, 120.dp)
    val pageRequests = MutableSharedFlow<Pair<Int, Boolean>>(extraBufferCapacity = 2)

    val currentPage: Int get() = pager?.currentPage ?: 0
    val locked: Boolean get() = settings.lockLayout

    fun anyOverlay() = drawerOpen || openFolderId != null || movingId != null || homeMenuOpen ||
        widgetPickerOpen || menuId != null || renameTarget != null || resizeTarget != null || confirmRemovePage != null

    /** Back: close the top-most thing. The home screen itself never closes. */
    fun back(): Boolean {
        if (!anyOverlay()) return false
        when {
            renameTarget != null -> renameTarget = null
            resizeTarget != null -> resizeTarget = null
            confirmRemovePage != null -> confirmRemovePage = null
            menuId != null -> menuId = null
            widgetPickerOpen -> widgetPickerOpen = false
            homeMenuOpen -> homeMenuOpen = false
            openFolderId != null -> openFolderId = null
            drawerOpen -> drawerOpen = false
            movingId != null -> movingId = null
        }
        return true
    }

    fun closeAll() {
        drawerOpen = false; openFolderId = null; movingId = null; menuId = null; homeMenuOpen = false
        widgetPickerOpen = false; renameTarget = null; resizeTarget = null; confirmRemovePage = null
    }

    /** Home button: from another app just close overlays; while on home also return to the main page. */
    fun onHomePressed(wasVisible: Boolean) {
        val hadOverlay = anyOverlay()
        closeAll()
        if (wasVisible && !hadOverlay) pageRequests.tryEmit(settings.defaultPage to true)
    }

    // ------------------------------------------------------------------ launching

    fun launch(key: AppKey, view: View?, bounds: Rect?) {
        val opts = launchOptions(view, bounds)
        if (!app.apps.launch(key, bounds, opts)) {
            val entry = app.apps.find(key)
            val msg = if (entry != null && app.apps.isQuiet(entry.user)) "Work apps are paused" else "Can't open this app"
            toast(msg)
            return
        }
        store.update { Layout.recordLaunch(it, key) }
        if (drawerOpen) closeDrawerSoon()
        if (openFolderId != null) openFolderId = null
    }

    fun launchShortcut(s: ShortcutInfo, view: View?, bounds: Rect?) {
        menuId = null
        if (!app.apps.startShortcut(s, bounds)) toast("Can't open this shortcut")
    }

    private fun closeDrawerSoon() {
        // Close after the launch animation has started, so the drawer doesn't flash.
        activity.window.decorView.postDelayed({ drawerOpen = false }, 350)
    }

    private fun launchOptions(view: View?, b: Rect?): android.os.Bundle? {
        if (view == null || b == null) return null
        return when (settings.animations) {
            AnimationLevel.OFF -> ActivityOptions.makeCustomAnimation(activity, 0, 0).toBundle()
            AnimationLevel.SUBTLE -> ActivityOptions.makeClipRevealAnimation(view, b.left, b.top, b.width(), b.height()).toBundle()
            AnimationLevel.STANDARD -> ActivityOptions.makeScaleUpAnimation(view, b.left, b.top, b.width(), b.height()).toBundle()
        }
    }

    // ------------------------------------------------------------------ clicks / moving

    fun onItemClick(item: HomeItem, view: View?, bounds: Rect?) {
        val moving = movingId
        if (moving != null) { dropOnItem(item.id); return }
        when (item) {
            is AppItem -> launch(item.app, view, bounds)
            is FolderItem -> openFolderId = item.id
            else -> Unit
        }
    }

    fun onItemLongClick(item: HomeItem) {
        if (movingId != null) return
        menuId = item.id
    }

    fun startMove(id: String) {
        menuId = null
        if (locked) { toast("Layout is locked. Unlock it in the home menu."); return }
        movingId = id
    }

    fun dropAtCell(page: Int, x: Int, y: Int) {
        val id = movingId ?: return
        val next = Layout.moveTo(store.value, id, page, x, y)
        if (next == null) toast("Not enough room there") else { store.update { next }; movingId = null }
    }

    fun dropOnDock(slot: Int) {
        val id = movingId ?: return
        val next = Layout.moveToDock(store.value, id, slot)
        if (next == null) toast("Widgets can't go in the dock") else { store.update { next }; movingId = null }
    }

    fun dropOnItem(targetId: String) {
        val id = movingId ?: return
        if (id == targetId) { movingId = null; return }
        val next = Layout.dropOnto(store.value, id, targetId)
        if (next == null) toast("Drop it on an app to make a folder, or on an empty spot")
        else { store.update { next }; movingId = null }
    }

    // ------------------------------------------------------------------ adding / removing

    fun addAppToHome(key: AppKey) {
        if (locked) { toast("Layout is locked"); return }
        val result = Layout.addToHome(store.value, AppItem(Layout.newId(), key), 1, 1, currentPage)
        if (result == null) { toast("Home screen is full"); return }
        store.update { result.first }
        toast("Added to page ${result.second + 1}")
    }

    fun addAppToDock(key: AppKey) {
        val c = store.value
        val slot = c.dock.indexOfFirst { it == null }
        if (slot < 0) { toast("The dock is full"); return }
        store.update { it.copy(dock = it.dock.toMutableList().also { d -> d[slot] = AppItem(Layout.newId(), key) }) }
    }

    fun addBuiltIn(kind: BuiltIn) {
        widgetPickerOpen = false
        val r = Layout.addToHome(store.value, BuiltInItem(Layout.newId(), kind), kind.defaultW, kind.defaultH, currentPage)
        if (r == null) { toast("No room for this widget"); return }
        store.update { r.first }
        pageRequests.tryEmit(r.second to true)
    }

    /** Called by the activity once Android has bound (and configured) the widget. */
    fun placeWidget(appWidgetId: Int, provider: String, w: Int, h: Int, page: Int): Boolean {
        val r = Layout.addToHome(store.value, WidgetItem(Layout.newId(), appWidgetId, provider), w, h, page) ?: return false
        store.update { r.first }
        pageRequests.tryEmit(r.second to true)
        return true
    }

    fun removeItem(id: String) {
        menuId = null
        val item = Layout.find(store.value, id)
        if (item is WidgetItem) app.widgets.delete(item.appWidgetId)
        store.update { Layout.remove(it, id) }
    }

    fun removeFromFolder(folderId: String, key: AppKey) {
        val folder = Layout.find(store.value, folderId) as? FolderItem ?: return
        val next = Layout.collapseFolder(folder.copy(apps = folder.apps - key))
        store.update { Layout.replaceItem(it, folderId, next) }
        if (next !is FolderItem) openFolderId = null
    }

    /** Takes an app out of a folder and puts it on the home screen. */
    fun moveOutOfFolder(folderId: String, key: AppKey) {
        removeFromFolder(folderId, key)
        addAppToHome(key)
    }

    fun rename(id: String, name: String) {
        renameTarget = null
        val clean = name.trim()
        val item = Layout.find(store.value, id)
        if (item is FolderItem) {
            store.update { Layout.replaceItem(it, id, item.copy(name = clean.ifEmpty { "Folder" })) }
        } else {
            // App label (keyed by AppKey id). Empty = back to the app's own name.
            store.update { c -> c.copy(renamed = if (clean.isEmpty()) c.renamed - id else c.renamed + (id to clean)) }
        }
    }

    fun hideApp(key: AppKey) { store.update { it.copy(hidden = it.hidden + key.id) }; toast("Hidden. Show it again in NIGHTFALL settings › App drawer.") }

    fun uninstall(entry: AppEntry) { menuId = null; SystemActions.uninstall(activity, entry.key.pkg, entry.user) }

    fun addPage() {
        homeMenuOpen = false
        store.update { Layout.addPage(it) }
        pageRequests.tryEmit(store.value.pageCount - 1 to true)
    }

    fun removePage(page: Int) {
        confirmRemovePage = null
        val (next, removed) = Layout.removePage(store.value, page)
        removed.forEach { (it.item as? WidgetItem)?.let { w -> app.widgets.delete(w.appWidgetId) } }
        store.update { next }
    }

    fun toggleLock() { homeMenuOpen = false; store.updateSettings { it.copy(lockLayout = !it.lockLayout) } }

    // ------------------------------------------------------------------ gestures

    private var lastSwipeAt = 0L

    fun onVerticalSwipe(up: Boolean) {
        val now = android.os.SystemClock.uptimeMillis()
        if (now - lastSwipeAt < 400) return // one physical swipe = one action
        lastSwipeAt = now
        if (drawerOpen) { if (!up) drawerOpen = false; return }
        if (anyOverlay()) return
        gesture(if (up) settings.swipeUp else settings.swipeDown)
    }

    fun gesture(action: GestureAction) {
        when (action) {
            GestureAction.NONE -> Unit
            GestureAction.APP_DRAWER -> { drawerSearchFocus = settings.drawerAutoKeyboard; drawerOpen = true }
            GestureAction.SEARCH -> { drawerSearchFocus = true; drawerOpen = true }
            GestureAction.NOTIFICATIONS -> if (!SystemActions.expandNotifications(activity)) { drawerSearchFocus = true; drawerOpen = true }
            GestureAction.SETTINGS -> activity.openSettings()
            GestureAction.DEFAULT_PAGE -> pageRequests.tryEmit(settings.defaultPage to true)
            GestureAction.ASSISTANT -> SystemActions.openAssistant(activity)
        }
    }

    fun toast(msg: String) = Toast.makeText(activity, msg, Toast.LENGTH_SHORT).show()
}
