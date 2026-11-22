package me.ibrahybrid.nightfall.launcher.ui.home

import android.app.WallpaperManager
import android.content.pm.ShortcutInfo
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AspectRatio
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.DriveFileRenameOutline
import androidx.compose.material.icons.outlined.FolderOpen
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.OpenWith
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import me.ibrahybrid.nightfall.launcher.apps.AppEntry
import me.ibrahybrid.nightfall.launcher.apps.IconSpec
import me.ibrahybrid.nightfall.launcher.data.AppItem
import me.ibrahybrid.nightfall.launcher.data.BackgroundMode
import me.ibrahybrid.nightfall.launcher.data.BuiltInItem
import me.ibrahybrid.nightfall.launcher.data.DockStyle
import me.ibrahybrid.nightfall.launcher.data.FolderItem
import me.ibrahybrid.nightfall.launcher.data.HomeItem
import me.ibrahybrid.nightfall.launcher.data.LauncherConfig
import me.ibrahybrid.nightfall.launcher.data.Placed
import me.ibrahybrid.nightfall.launcher.data.WidgetItem
import me.ibrahybrid.nightfall.launcher.launcher
import me.ibrahybrid.nightfall.launcher.ui.theme.LocalAccent
import me.ibrahybrid.nightfall.launcher.ui.theme.LocalMotion
import me.ibrahybrid.nightfall.launcher.ui.theme.NF
import kotlin.math.abs

@Composable
fun HomeScreen(c: HomeController) {
    val config by c.store.state.collectAsStateWithLifecycle()
    val appList by c.app.apps.apps.collectAsStateWithLifecycle()
    val apps = remember(appList) { appList.associateBy { it.key.id } }
    val s = config.settings
    val density = LocalDensity.current
    val motion = LocalMotion.current
    val accent = LocalAccent.current

    val iconSize = 54.dp * s.iconScale
    val spec = with(density) { IconSpec(s.iconStyle, s.iconShape, accent.toArgbInt(), iconSize.roundToPx()) }

    val pager = rememberPagerState(initialPage = s.defaultPage.coerceAtMost(config.pageCount - 1)) { config.pageCount }
    c.pager = pager
    LaunchedEffect(pager) {
        c.pageRequests.collect { (page, animate) ->
            val target = page.coerceIn(0, config.pageCount - 1)
            if (animate && motion.enabled) pager.animateScrollToPage(target) else pager.scrollToPage(target)
        }
    }
    WallpaperScroll(pager.let { { it.currentPage + it.currentPageOffsetFraction } }, config.pageCount, s.wallpaperScrolling)

    val swipeThreshold = with(density) { 56.dp.toPx() }

    CompositionLocalProvider(LocalIconSpec provides spec, LocalIconSize provides iconSize) {
        Box(
            Modifier
                .fillMaxSize()
                .background(
                    when (s.background) {
                        BackgroundMode.WALLPAPER -> Color.Transparent
                        BackgroundMode.DIMMED -> NF.Black.copy(alpha = s.dimAmount)
                        BackgroundMode.BLACK -> NF.Black
                    },
                )
                .pointerInput(Unit) {
                    // Observe whole gestures without consuming them, so the pager, icons and widgets
                    // keep working. A mostly-vertical swipe that no scrolling child used is a gesture.
                    awaitEachGesture {
                        val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Final)
                        var last = down.position
                        var scrolledByChild = false
                        while (true) {
                            val ev = awaitPointerEvent(PointerEventPass.Final)
                            val ch = ev.changes.firstOrNull { it.id == down.id } ?: break
                            if (ev.changes.size > 1) { scrolledByChild = true }
                            if (ch.isConsumed && ch.positionChanged() && abs(ch.position.y - ch.previousPosition.y) > abs(ch.position.x - ch.previousPosition.x)) scrolledByChild = true
                            last = ch.position
                            if (!ch.pressed) break
                        }
                        val dy = last.y - down.position.y
                        val dx = last.x - down.position.x
                        if (!scrolledByChild && abs(dy) > swipeThreshold && abs(dy) > 1.5f * abs(dx)) c.onVerticalSwipe(up = dy < 0)
                    }
                },
        ) {
            Column(Modifier.fillMaxSize().systemBarsPadding()) {
                HorizontalPager(
                    state = pager,
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    beyondViewportPageCount = 1,
                    key = { it },
                ) { page -> PageGrid(c, config, apps, page) }

                if (s.pageIndicator && config.pageCount > 1) PageIndicator(config.pageCount, pager.currentPage)
                if (s.dockEnabled) Dock(c, config, apps)
                else Spacer(Modifier.height(12.dp))
            }

            MoveBanner(c, config, Modifier.align(Alignment.TopCenter).statusBarsPadding())

            AnimatedVisibility(
                visible = c.drawerOpen,
                enter = if (motion.enabled) slideInVertically(motion.spec()) { it / 6 } + fadeIn(motion.spec()) else fadeIn(motion.spec()),
                exit = if (motion.enabled) slideOutVertically(motion.spec()) { it / 6 } + fadeOut(motion.spec()) else fadeOut(motion.spec()),
            ) { AppDrawer(c, config, appList) }

            FolderOverlay(c, config, apps)
            HomeMenu(c, config)
            if (c.widgetPickerOpen) WidgetPicker(c)
            Dialogs(c, config, apps)
        }
    }
}

private fun Color.toArgbInt(): Int = android.graphics.Color.argb(alpha, red, green, blue)

/** Moves the wallpaper with the pages (standard launcher behaviour), or keeps it centred. */
@Composable
private fun WallpaperScroll(position: () -> Float, pages: Int, enabled: Boolean) {
    val context = LocalContext.current
    val view = LocalView.current
    LaunchedEffect(pages, enabled) {
        val wm = WallpaperManager.getInstance(context)
        snapshotFlow(position).collect { pos ->
            val token = view.windowToken ?: return@collect
            runCatching {
                if (!enabled || pages <= 1) {
                    wm.setWallpaperOffsetSteps(0f, 0f); wm.setWallpaperOffsets(token, 0.5f, 0.5f)
                } else {
                    wm.setWallpaperOffsetSteps(1f / (pages - 1), 0f)
                    wm.setWallpaperOffsets(token, (pos / (pages - 1)).coerceIn(0f, 1f), 0.5f)
                }
            }
        }
    }
}

@Composable
private fun PageIndicator(count: Int, current: Int) {
    val accent = LocalAccent.current
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), horizontalArrangement = Arrangement.Center) {
        repeat(count) { i ->
            Box(
                Modifier.padding(horizontal = 4.dp).size(if (i == current) 7.dp else 5.dp)
                    .background(if (i == current) accent else NF.White.copy(alpha = 0.35f), CircleShape),
            )
        }
    }
}

// ---------------------------------------------------------------------------------- grid

@Composable
private fun PageGrid(c: HomeController, config: LauncherConfig, apps: Map<String, AppEntry>, page: Int) {
    val s = config.settings
    val accent = LocalAccent.current
    BoxWithConstraints(Modifier.fillMaxSize().padding(horizontal = 8.dp, vertical = 4.dp)) {
        val cellW = maxWidth / s.columns
        val cellH = maxHeight / s.rows
        val density = LocalDensity.current
        val cellWpx = with(density) { cellW.toPx() }
        val cellHpx = with(density) { cellH.toPx() }
        SideEffect { c.metrics = GridMetrics(cellWpx, cellHpx, cellW, cellH) }

        // Empty space: long-press = home menu, double-tap = gesture, tap while moving = drop here.
        Box(
            Modifier.fillMaxSize().pointerInput(page, cellWpx, cellHpx) {
                detectTapGestures(
                    onTap = { o: Offset -> if (c.movingId != null) c.dropAtCell(page, (o.x / cellWpx).toInt(), (o.y / cellHpx).toInt()) },
                    onDoubleTap = { if (c.movingId == null) c.gesture(c.store.value.settings.doubleTap) },
                    onLongPress = { if (c.movingId == null) c.homeMenuOpen = true },
                )
            },
        )

        if (c.movingId != null) {
            Canvas(Modifier.fillMaxSize()) {
                for (x in 0 until s.columns) for (y in 0 until s.rows) {
                    drawCircle(accent.copy(alpha = 0.35f), radius = 2.5.dp.toPx(), center = Offset(cellWpx * (x + 0.5f), cellHpx * (y + 0.5f)))
                }
            }
        }

        for (p in config.items) {
            if (p.page != page) continue
            key(p.item.id) {
                Box(
                    Modifier
                        .offset(cellW * p.x, cellH * p.y)
                        .size(cellW * p.w, cellH * p.h)
                        .then(if (c.movingId == p.item.id) Modifier.alpha(0.45f).border(1.dp, accent, RoundedCornerShape(16.dp)) else Modifier),
                    contentAlignment = Alignment.Center,
                ) {
                    HomeItemView(c, config, apps, p.item, cellW * p.w, cellH * p.h, inDock = false)
                }
            }
        }
    }
}

@Composable
fun HomeItemView(c: HomeController, config: LauncherConfig, apps: Map<String, AppEntry>, item: HomeItem, w: Dp, h: Dp, inDock: Boolean) {
    val s = config.settings
    val showLabel = if (inDock) s.dockLabels else s.homeLabels
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        when (item) {
            is AppItem -> {
                val entry = apps[item.app.id]
                if (entry != null) {
                    AppTile(
                        entry, if (showLabel) config.renamed[entry.key.id] ?: entry.label else null,
                        modifier = Modifier.fillMaxSize(),
                        onClick = { v, r -> c.onItemClick(item, v, r) },
                        onLongClick = { c.onItemLongClick(item) },
                    )
                } else if (c.movingId == null) {
                    // App not available (uninstalled from a paused work profile, SD card...). Keep the spot quietly.
                    Box(Modifier.size(LocalIconSize.current).border(1.dp, NF.Outline, RoundedCornerShape(16.dp)).clickable { c.menuId = item.id })
                }
            }
            is FolderItem -> FolderTile(
                if (showLabel) item.name else null, item.apps.mapNotNull { apps[it.id] },
                modifier = Modifier.fillMaxSize(),
                onClick = { c.onItemClick(item, null, null) },
                onLongClick = { c.onItemLongClick(item) },
            )
            is WidgetItem -> HostedWidget(c, item, w, h)
            is BuiltInItem -> BuiltInWidget(item.kind, config, apps, c) { c.onItemLongClick(item) }
        }
        ItemMenu(c, config, apps, item)
    }
}

/** A widget from another app, kept alive across recompositions by WidgetManager. */
@Composable
private fun HostedWidget(c: HomeController, item: WidgetItem, w: Dp, h: Dp) {
    val view = remember(item.appWidgetId) { c.app.widgets.view(item.appWidgetId) }
    if (view == null) {
        Box(
            Modifier.fillMaxSize().padding(6.dp).border(1.dp, NF.Outline, RoundedCornerShape(16.dp)).clickable { c.menuId = item.id },
            contentAlignment = Alignment.Center,
        ) { Text("Widget unavailable", color = NF.TextDim, fontSize = 12.sp) }
        return
    }
    AndroidView(
        factory = { view },
        modifier = Modifier.fillMaxSize(),
        update = { v ->
            v.onLongPress = { if (c.movingId == null) c.menuId = item.id }
            v.reportSize(w.value, h.value)
        },
    )
    // While moving another item, a tap on the widget should not reach it.
    if (c.movingId != null) Box(Modifier.fillMaxSize().clickable { c.dropOnItem(item.id) })
}

// ---------------------------------------------------------------------------------- dock

@Composable
private fun Dock(c: HomeController, config: LauncherConfig, apps: Map<String, AppEntry>) {
    val s = config.settings
    val accent = LocalAccent.current
    val height = LocalIconSize.current + if (s.dockLabels) 40.dp else 24.dp
    Row(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 8.dp)
            .height(height)
            .then(
                when (s.dockStyle) {
                    DockStyle.NONE -> Modifier
                    DockStyle.GRAPHITE -> Modifier.background(NF.Graphite.copy(alpha = 0.72f), RoundedCornerShape(28.dp))
                    DockStyle.OUTLINE -> Modifier.border(1.dp, NF.Outline, RoundedCornerShape(28.dp))
                },
            )
            .padding(horizontal = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        config.dock.forEachIndexed { slot, item ->
            Box(Modifier.weight(1f).fillMaxHeight(), contentAlignment = Alignment.Center) {
                if (item != null) {
                    key(item.id) {
                        Box(Modifier.fillMaxSize().then(if (c.movingId == item.id) Modifier.alpha(0.45f) else Modifier)) {
                            HomeItemView(c, config, apps, item, 0.dp, 0.dp, inDock = true)
                        }
                    }
                } else if (c.movingId != null) {
                    Box(
                        Modifier.size(LocalIconSize.current).border(1.dp, accent.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                            .clickable { c.dropOnDock(slot) },
                    )
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------------- menus

@Composable
private fun ItemMenu(c: HomeController, config: LauncherConfig, apps: Map<String, AppEntry>, item: HomeItem) {
    val open = c.menuId == item.id
    val locked = config.settings.lockLayout
    DropdownMenu(
        expanded = open, onDismissRequest = { c.menuId = null },
        offset = DpOffset(8.dp, 0.dp),
        containerColor = NF.Graphite, shape = RoundedCornerShape(18.dp),
    ) {
        when (item) {
            is AppItem -> {
                val entry = apps[item.app.id]
                if (entry != null) AppShortcuts(c, entry)
                if (!locked) {
                    MenuEntry("Move", Icons.Outlined.OpenWith) { c.startMove(item.id) }
                    MenuEntry("Rename", Icons.Outlined.DriveFileRenameOutline) { c.menuId = null; c.renameTarget = item.app.id }
                    MenuEntry("Remove from home", Icons.Outlined.DeleteOutline) { c.removeItem(item.id) }
                }
                if (entry != null) {
                    MenuEntry("App info", Icons.Outlined.Info) { c.menuId = null; c.app.apps.openAppInfo(entry.key, null) }
                    if (!entry.isSystem) MenuEntry("Uninstall", Icons.Outlined.Delete, danger = true) { c.uninstall(entry) }
                }
            }
            is FolderItem -> {
                MenuEntry("Open", Icons.Outlined.FolderOpen) { c.menuId = null; c.openFolderId = item.id }
                if (!locked) {
                    MenuEntry("Rename", Icons.Outlined.DriveFileRenameOutline) { c.menuId = null; c.renameTarget = item.id }
                    MenuEntry("Move", Icons.Outlined.OpenWith) { c.startMove(item.id) }
                    MenuEntry("Remove folder", Icons.Outlined.DeleteOutline) { c.removeItem(item.id) }
                }
            }
            is WidgetItem -> {
                if (c.app.widgets.isReconfigurable(item.appWidgetId)) {
                    MenuEntry("Widget settings", Icons.Outlined.Tune) { c.menuId = null; c.activity.reconfigureWidget(item.appWidgetId) }
                }
                if (!locked) {
                    MenuEntry("Resize", Icons.Outlined.AspectRatio) { c.menuId = null; c.resizeTarget = item.id }
                    MenuEntry("Move", Icons.Outlined.OpenWith) { c.startMove(item.id) }
                    MenuEntry("Remove", Icons.Outlined.DeleteOutline) { c.removeItem(item.id) }
                }
            }
            is BuiltInItem -> {
                MenuEntry("NIGHTFALL settings", Icons.Outlined.Settings) { c.menuId = null; c.activity.openSettings() }
                if (!locked) {
                    MenuEntry("Resize", Icons.Outlined.AspectRatio) { c.menuId = null; c.resizeTarget = item.id }
                    MenuEntry("Move", Icons.Outlined.OpenWith) { c.startMove(item.id) }
                    MenuEntry("Remove", Icons.Outlined.DeleteOutline) { c.removeItem(item.id) }
                }
            }
        }
        if (locked) Text("Layout locked", color = NF.TextDim, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
    }
}

/** The app's own shortcuts (e.g. "New chat"). Android only allows this for the default Home app. */
@Composable
fun AppShortcuts(c: HomeController, entry: AppEntry) {
    val view = LocalView.current
    val densityDpi = androidx.compose.ui.platform.LocalConfiguration.current.densityDpi
    val shortcuts: List<ShortcutInfo> by produceState(emptyList(), entry) {
        value = withContext(Dispatchers.IO) { c.app.apps.shortcuts(entry) }
    }
    if (shortcuts.isEmpty()) return
    val spec = LocalIconSpec.current
    shortcuts.forEach { sc ->
        val icon: ImageBitmap? by produceState<ImageBitmap?>(null, sc.id) {
            value = withContext(Dispatchers.Default) {
                val d = c.app.apps.shortcutIcon(sc, densityDpi) ?: return@withContext null
                spec?.let { c.app.icons.drawableIcon("sc:${sc.`package`}/${sc.id}", d, it.copy(sizePx = it.sizePx / 2)) }
            }
        }
        androidx.compose.material3.DropdownMenuItem(
            text = { Text(sc.shortLabel?.toString() ?: sc.id, color = NF.White) },
            leadingIcon = {
                icon?.let { androidx.compose.foundation.Image(it, null, Modifier.size(22.dp)) } ?: Spacer(Modifier.size(22.dp))
            },
            onClick = { c.launchShortcut(sc, view, null) },
        )
    }
    HorizontalDivider(color = NF.Outline, modifier = Modifier.padding(vertical = 4.dp))
}

@Composable
private fun MoveBanner(c: HomeController, config: LauncherConfig, modifier: Modifier) {
    val id = c.movingId ?: return
    val accent = LocalAccent.current
    Row(
        modifier.padding(12.dp).fillMaxWidth().background(NF.Graphite, RoundedCornerShape(18.dp)).border(1.dp, NF.Outline, RoundedCornerShape(18.dp))
            .padding(start = 16.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val item = me.ibrahybrid.nightfall.launcher.data.Layout.find(config, id)
        val hint = if (item is AppItem) "Tap an empty spot, the dock, or another app to make a folder. Swipe for other pages."
            else "Tap an empty spot. Swipe for other pages."
        Text(hint, color = NF.White, fontSize = 13.sp, modifier = Modifier.weight(1f))
        TextButton(onClick = { c.movingId = null }) { Text("Done", color = accent) }
    }
}

@Composable
fun Scrim(onClick: () -> Unit, alpha: Float = 0.6f) {
    Box(
        Modifier.fillMaxSize().background(NF.Black.copy(alpha = alpha))
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null, onClick = onClick),
    )
}
