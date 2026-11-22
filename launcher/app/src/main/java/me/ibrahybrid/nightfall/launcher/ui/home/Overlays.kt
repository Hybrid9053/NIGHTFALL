package me.ibrahybrid.nightfall.launcher.ui.home

import android.appwidget.AppWidgetProviderInfo
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ArrowBack
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.LockOpen
import androidx.compose.material.icons.outlined.Remove
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Wallpaper
import androidx.compose.material.icons.outlined.Widgets
import androidx.compose.material.icons.outlined.AddToHomeScreen
import androidx.compose.material.icons.outlined.RemoveCircleOutline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.graphics.drawable.toBitmap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import me.ibrahybrid.nightfall.launcher.apps.AppEntry
import me.ibrahybrid.nightfall.launcher.data.BuiltIn
import me.ibrahybrid.nightfall.launcher.data.FolderItem
import me.ibrahybrid.nightfall.launcher.data.LauncherConfig
import me.ibrahybrid.nightfall.launcher.data.Layout
import me.ibrahybrid.nightfall.launcher.data.Placed
import me.ibrahybrid.nightfall.launcher.system.SystemActions
import me.ibrahybrid.nightfall.launcher.ui.theme.LocalAccent
import me.ibrahybrid.nightfall.launcher.ui.theme.LocalMotion
import me.ibrahybrid.nightfall.launcher.ui.theme.NF

// ---------------------------------------------------------------------------------- folder

@Composable
fun FolderOverlay(c: HomeController, config: LauncherConfig, apps: Map<String, AppEntry>) {
    val motion = LocalMotion.current
    val folder = c.openFolderId?.let { Layout.find(config, it) } as? FolderItem
    AnimatedVisibility(folder != null, enter = fadeIn(motion.spec()), exit = fadeOut(motion.spec())) {
        // Keep showing the last folder while the exit animation runs.
        val f = remember { mutableStateOf(folder) }
        if (folder != null) f.value = folder
        val shown = f.value ?: return@AnimatedVisibility
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Scrim({ c.openFolderId = null })
            Column(
                Modifier
                    .animateEnterExit(enter = scaleIn(motion.spec(), initialScale = 0.92f), exit = scaleOut(motion.spec(), targetScale = 0.92f))
                    .padding(24.dp).fillMaxWidth()
                    .background(NF.Graphite, RoundedCornerShape(28.dp))
                    .clickable(remember { MutableInteractionSource() }, null) {}
                    .padding(vertical = 18.dp, horizontal = 10.dp),
            ) {
                Text(
                    shown.name, color = NF.White, fontSize = 20.sp,
                    modifier = Modifier.fillMaxWidth().clickable(enabled = !config.settings.lockLayout) { c.renameTarget = shown.id }
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                )
                LazyVerticalGrid(GridCells.Fixed(4), Modifier.heightIn(max = 460.dp).padding(top = 8.dp)) {
                    items(shown.apps, key = { it.id }) { key ->
                        val e = apps[key.id] ?: return@items
                        var menu by remember { mutableStateOf(false) }
                        Box(Modifier.padding(vertical = 8.dp)) {
                            AppTile(
                                e, config.renamed[e.key.id] ?: e.label, Modifier.fillMaxWidth(),
                                onClick = { v, r -> c.launch(e.key, v, r) },
                                onLongClick = { menu = true },
                            )
                            DropdownMenu(menu, { menu = false }, containerColor = NF.Graphite2, shape = RoundedCornerShape(18.dp)) {
                                AppShortcuts(c, e)
                                if (!config.settings.lockLayout) {
                                    MenuEntry("Move to home screen", Icons.Outlined.AddToHomeScreen) { menu = false; c.moveOutOfFolder(shown.id, e.key) }
                                    MenuEntry("Remove from folder", Icons.Outlined.RemoveCircleOutline) { menu = false; c.removeFromFolder(shown.id, e.key) }
                                }
                                MenuEntry("App info", Icons.Outlined.Info) { menu = false; c.app.apps.openAppInfo(e.key, null) }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------------- home menu

@Composable
fun HomeMenu(c: HomeController, config: LauncherConfig) {
    val motion = LocalMotion.current
    val context = LocalContext.current
    val locked = config.settings.lockLayout
    AnimatedVisibility(c.homeMenuOpen, enter = fadeIn(motion.spec()), exit = fadeOut(motion.spec())) {
        Box(Modifier.fillMaxSize()) {
            Scrim({ c.homeMenuOpen = false }, alpha = 0.45f)
            Column(
                Modifier.align(Alignment.BottomCenter)
                    .animateEnterExit(enter = slideInVertically(motion.spec()) { it / 3 }, exit = slideOutVertically(motion.spec()) { it / 3 })
                    .navigationBarsPadding().padding(12.dp).fillMaxWidth()
                    .background(NF.Graphite, RoundedCornerShape(28.dp)).padding(vertical = 14.dp, horizontal = 8.dp),
            ) {
                Text("Page ${c.currentPage + 1} of ${config.pageCount}", color = NF.TextDim, fontSize = 12.sp, letterSpacing = 1.sp,
                    modifier = Modifier.padding(start = 12.dp, bottom = 8.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                    MenuButton(Icons.Outlined.Widgets, "Widgets", enabled = !locked) { c.homeMenuOpen = false; c.widgetPickerOpen = true }
                    MenuButton(Icons.Outlined.Wallpaper, "Wallpaper") { c.homeMenuOpen = false; SystemActions.openWallpaperPicker(context) }
                    MenuButton(Icons.Outlined.Settings, "Settings") { c.homeMenuOpen = false; c.activity.openSettings() }
                }
                Spacer(Modifier.height(10.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                    MenuButton(Icons.Outlined.Add, "Add page", enabled = !locked && config.pageCount < 7) { c.addPage() }
                    MenuButton(Icons.Outlined.DeleteOutline, "Remove page", enabled = !locked && config.pageCount > 1) {
                        c.homeMenuOpen = false
                        val page = c.currentPage
                        if (config.items.none { it.page == page }) c.removePage(page) else c.confirmRemovePage = page
                    }
                    MenuButton(if (locked) Icons.Outlined.LockOpen else Icons.Outlined.Lock, if (locked) "Unlock layout" else "Lock layout") { c.toggleLock() }
                }
            }
        }
    }
}

@Composable
private fun MenuButton(icon: ImageVector, label: String, enabled: Boolean = true, onClick: () -> Unit) {
    val tint = if (enabled) LocalAccent.current else NF.Outline
    Column(
        Modifier.width(100.dp).clickable(enabled = enabled, onClick = onClick).padding(vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.size(48.dp).background(NF.Graphite2, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
            Icon(icon, null, tint = tint, modifier = Modifier.size(22.dp))
        }
        Spacer(Modifier.height(6.dp))
        Text(label, color = if (enabled) NF.White else NF.TextDim, fontSize = 12.sp)
    }
}

// ---------------------------------------------------------------------------------- widget picker

private data class ProviderRow(val info: AppWidgetProviderInfo, val label: String, val appLabel: String, val w: Int, val h: Int)

@Composable
fun WidgetPicker(c: HomeController) {
    val context = LocalContext.current
    val accent = LocalAccent.current
    var query by remember { mutableStateOf("") }
    val m = c.metrics
    val cols = c.store.value.settings.columns
    val rows: List<ProviderRow> by produceState(emptyList<ProviderRow>()) {
        value = withContext(Dispatchers.IO) {
            val pm = context.packageManager
            c.app.widgets.providers().map { info ->
                val appLabel = runCatching { pm.getApplicationLabel(pm.getApplicationInfo(info.provider.packageName, 0)).toString() }.getOrDefault(info.provider.packageName)
                val w = if (info.targetCellWidth > 0) info.targetCellWidth else kotlin.math.ceil(info.minWidth / m.cellWidthPx).toInt()
                val h = if (info.targetCellHeight > 0) info.targetCellHeight else kotlin.math.ceil(info.minHeight / m.cellHeightPx).toInt()
                ProviderRow(info, info.loadLabel(pm) ?: appLabel, appLabel, w.coerceIn(1, cols), h.coerceAtLeast(1))
            }.sortedWith(compareBy({ it.appLabel.lowercase() }, { it.label.lowercase() }))
        }
    }
    val q = query.trim().lowercase()
    val filtered = rows.filter { q.isEmpty() || it.label.lowercase().contains(q) || it.appLabel.lowercase().contains(q) }
    // Weather and calendar widgets first: the most common reason to add a widget.
    val suggested = filtered.filter { r -> listOf("weather", "calendar", "clock", "agenda").any { r.label.lowercase().contains(it) || r.appLabel.lowercase().contains(it) } }

    Column(Modifier.fillMaxSize().background(NF.Black).statusBarsPadding().navigationBarsPadding()) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(8.dp)) {
            IconButton(onClick = { c.widgetPickerOpen = false }) { Icon(Icons.Outlined.ArrowBack, "Back", tint = NF.White) }
            Text("Widgets", color = NF.White, fontSize = 22.sp)
        }
        Row(
            Modifier.padding(horizontal = 16.dp).fillMaxWidth().height(44.dp).background(NF.Graphite, RoundedCornerShape(22.dp)).padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.Outlined.Search, null, tint = NF.TextDim, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(10.dp))
            Box(Modifier.weight(1f)) {
                if (query.isEmpty()) Text("Search widgets", color = NF.TextDim, fontSize = 14.sp)
                BasicTextField(query, { query = it }, singleLine = true, textStyle = TextStyle(color = NF.White, fontSize = 14.sp),
                    cursorBrush = SolidColor(accent), modifier = Modifier.fillMaxWidth())
            }
        }
        LazyColumn(Modifier.weight(1f), contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp)) {
            if (q.isEmpty()) {
                item { PickerHeader("NIGHTFALL") }
                items(BuiltIn.entries) { b ->
                    PickerRow(null, b.title, "${b.defaultW}×${b.defaultH}") { c.addBuiltIn(b) }
                }
            }
            if (suggested.isNotEmpty() && q.isEmpty()) {
                item { PickerHeader("WEATHER & CALENDAR") }
                items(suggested, key = { "s" + it.info.provider.flattenToString() + it.info.profile.hashCode() }) { r -> ProviderItem(c, r) }
            }
            item { PickerHeader(if (rows.isEmpty()) "LOADING…" else "ALL WIDGETS") }
            items(filtered, key = { it.info.provider.flattenToString() + it.info.profile.hashCode() }) { r -> ProviderItem(c, r) }
        }
    }
}

@Composable
private fun PickerHeader(text: String) {
    Text(text, color = LocalAccent.current, fontSize = 11.sp, letterSpacing = 2.sp, modifier = Modifier.padding(top = 18.dp, bottom = 8.dp))
}

@Composable
private fun ProviderItem(c: HomeController, r: ProviderRow) {
    val context = LocalContext.current
    val preview: ImageBitmap? by produceState<ImageBitmap?>(null, r.info) {
        value = withContext(Dispatchers.IO) {
            val d = runCatching { r.info.loadPreviewImage(context, 0) ?: r.info.loadIcon(context, 0) }.getOrNull()
            d?.let { runCatching { it.toBitmap(it.intrinsicWidth.coerceIn(1, 600), it.intrinsicHeight.coerceIn(1, 600)).asImageBitmap() }.getOrNull() }
        }
    }
    PickerRow(preview, r.label, "${r.appLabel} · ${r.w}×${r.h}") { c.activity.addWidget(r.info) }
}

@Composable
private fun PickerRow(preview: ImageBitmap?, title: String, subtitle: String, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 4.dp).background(NF.Graphite, RoundedCornerShape(18.dp)).clickable(onClick = onClick).padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(64.dp).background(NF.Graphite2, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
            if (preview != null) Image(preview, null, Modifier.size(56.dp), contentScale = ContentScale.Fit)
            else Icon(Icons.Outlined.Widgets, null, tint = LocalAccent.current)
        }
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(title, color = NF.White, fontSize = 15.sp, maxLines = 2)
            Text(subtitle, color = NF.TextDim, fontSize = 12.sp, maxLines = 1)
        }
    }
}

// ---------------------------------------------------------------------------------- dialogs

@Composable
fun Dialogs(c: HomeController, config: LauncherConfig, apps: Map<String, AppEntry>) {
    c.renameTarget?.let { id ->
        val folder = Layout.find(config, id) as? FolderItem
        val initial = folder?.name ?: config.renamed[id] ?: apps[id]?.label.orEmpty()
        var text by remember(id) { mutableStateOf(initial) }
        AlertDialog(
            onDismissRequest = { c.renameTarget = null },
            containerColor = NF.Graphite,
            title = { Text(if (folder != null) "Folder name" else "App name", color = NF.White) },
            text = {
                Column {
                    OutlinedTextField(text, { text = it }, singleLine = true, colors = fieldColors())
                    if (folder == null) Text("Leave empty to use the app's own name.", color = NF.TextDim, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
                }
            },
            confirmButton = { TextButton({ c.rename(id, text) }) { Text("Save", color = LocalAccent.current) } },
            dismissButton = { TextButton({ c.renameTarget = null }) { Text("Cancel", color = NF.TextDim) } },
        )
    }

    c.resizeTarget?.let { id ->
        val p: Placed = config.items.firstOrNull { it.item.id == id } ?: run { c.resizeTarget = null; return@let }
        var w by remember(id) { mutableIntStateOf(p.w) }
        var h by remember(id) { mutableIntStateOf(p.h) }
        val s = config.settings
        fun ok(nw: Int, nh: Int) = Layout.fits(config.items, p.page, p.x, p.y, nw, nh, s.columns, s.rows, ignoreId = id)
        AlertDialog(
            onDismissRequest = { c.resizeTarget = null },
            containerColor = NF.Graphite,
            title = { Text("Widget size", color = NF.White) },
            text = {
                Column {
                    Stepper("Width", w, { if (w > 1) w-- }, { if (ok(w + 1, h)) w++ })
                    Stepper("Height", h, { if (h > 1) h-- }, { if (ok(w, h + 1)) h++ })
                    Text("Grows to the right and down, into free cells.", color = NF.TextDim, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
                }
            },
            confirmButton = {
                TextButton({
                    Layout.resize(config, id, w, h)?.let { next -> c.store.update { next } }
                    c.resizeTarget = null
                }) { Text("Apply", color = LocalAccent.current) }
            },
            dismissButton = { TextButton({ c.resizeTarget = null }) { Text("Cancel", color = NF.TextDim) } },
        )
    }

    c.confirmRemovePage?.let { page ->
        AlertDialog(
            onDismissRequest = { c.confirmRemovePage = null },
            containerColor = NF.Graphite,
            title = { Text("Remove page ${page + 1}?", color = NF.White) },
            text = { Text("Its shortcuts, folders and widgets are removed from the home screen. Apps stay installed and in the app drawer.", color = NF.TextDim) },
            confirmButton = { TextButton({ c.removePage(page) }) { Text("Remove", color = NF.Danger) } },
            dismissButton = { TextButton({ c.confirmRemovePage = null }) { Text("Cancel", color = NF.TextDim) } },
        )
    }
}

@Composable
private fun Stepper(label: String, value: Int, minus: () -> Unit, plus: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Text(label, color = NF.White, modifier = Modifier.weight(1f))
        IconButton(onClick = minus) { Icon(Icons.Outlined.Remove, "Smaller", tint = NF.Silver) }
        Text("$value", color = NF.White, fontSize = 18.sp, modifier = Modifier.width(28.dp))
        IconButton(onClick = plus) { Icon(Icons.Outlined.Add, "Larger", tint = NF.Silver) }
    }
}

@Composable
fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedTextColor = NF.White, unfocusedTextColor = NF.White,
    focusedBorderColor = LocalAccent.current, unfocusedBorderColor = NF.Outline, cursorColor = LocalAccent.current,
)

