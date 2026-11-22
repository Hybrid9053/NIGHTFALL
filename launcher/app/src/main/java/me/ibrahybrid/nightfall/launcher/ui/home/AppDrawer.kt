package me.ibrahybrid.nightfall.launcher.ui.home

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AddToHomeScreen
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Dock
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Shop
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.ibrahybrid.nightfall.launcher.apps.AppEntry
import me.ibrahybrid.nightfall.launcher.apps.Profile
import me.ibrahybrid.nightfall.launcher.data.DrawerSort
import me.ibrahybrid.nightfall.launcher.data.Layout
import me.ibrahybrid.nightfall.launcher.data.LauncherConfig
import me.ibrahybrid.nightfall.launcher.system.SystemActions
import me.ibrahybrid.nightfall.launcher.ui.theme.LocalAccent
import me.ibrahybrid.nightfall.launcher.ui.theme.NF
import java.text.Normalizer

private fun norm(s: String) = Normalizer.normalize(s, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "").lowercase()

/** Ranked search: label prefix, then word prefix, then initials ("gm" → Google Maps), then contains. */
fun searchApps(apps: List<AppEntry>, labels: Map<String, String>, query: String): List<AppEntry> {
    val q = norm(query.trim())
    if (q.isEmpty()) return apps
    return apps.mapNotNull { e ->
        val label = norm(labels[e.key.id] ?: e.label)
        val words = label.split(Regex("[\\s\\-_.]+")).filter { it.isNotEmpty() }
        val score = when {
            label.startsWith(q) -> 0
            words.any { it.startsWith(q) } -> 1
            words.joinToString("") { it.take(1) }.startsWith(q) -> 2
            label.contains(q) -> 3
            e.key.pkg.lowercase().contains(q) -> 4
            else -> return@mapNotNull null
        }
        score to e
    }.sortedBy { it.first }.map { it.second }
}

@Composable
fun AppDrawer(c: HomeController, config: LauncherConfig, all: List<AppEntry>) {
    val s = config.settings
    val context = LocalContext.current
    val accent = LocalAccent.current
    val keyboard = LocalSoftwareKeyboardController.current
    var query by remember { mutableStateOf("") }
    var profile by remember { mutableStateOf<Profile?>(null) }
    val focus = remember { FocusRequester() }
    val profiles = remember(all) { all.map { it.profile }.distinct() }

    val visible = remember(all, config.hidden, profile, s.drawerSort, config.usage) {
        all.filter { it.key.id !in config.hidden && (profile == null || it.profile == profile) }.let { list ->
            if (s.drawerSort == DrawerSort.MOST_USED) list.sortedByDescending { config.usage[it.key.id] ?: 0f } else list
        }
    }
    val results = remember(visible, query, config.renamed) { searchApps(visible, config.renamed, query) }
    val suggested = remember(visible, config.usage) {
        config.usage.entries.sortedByDescending { it.value }.mapNotNull { u -> visible.firstOrNull { it.key.id == u.key } }.take(s.drawerColumns)
    }

    LaunchedEffect(c.drawerSearchFocus) {
        if (c.drawerSearchFocus) { runCatching { focus.requestFocus() }; keyboard?.show() }
    }

    // Pull down at the top of the list closes the drawer.
    val threshold = with(LocalDensity.current) { 90.dp.toPx() }
    val closeOnPull = remember {
        object : NestedScrollConnection {
            var pulled = 0f
            override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
                if (source == NestedScrollSource.UserInput && available.y > 0) {
                    pulled += available.y
                    if (pulled > threshold) { pulled = 0f; keyboard?.hide(); c.drawerOpen = false }
                } else if (consumed.y != 0f) pulled = 0f
                return Offset.Zero
            }
        }
    }

    Column(
        Modifier.fillMaxSize().background(NF.Black.copy(alpha = s.drawerOpacity)).statusBarsPadding().imePadding(),
    ) {
        // Search field
        Row(
            Modifier.padding(horizontal = 16.dp, vertical = 12.dp).fillMaxWidth().height(48.dp)
                .background(NF.Graphite, RoundedCornerShape(24.dp)).padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.Outlined.Search, null, tint = NF.TextDim, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(10.dp))
            Box(Modifier.weight(1f)) {
                if (query.isEmpty()) Text("Search ${visible.size} apps", color = NF.TextDim, fontSize = 15.sp)
                BasicTextField(
                    value = query, onValueChange = { query = it }, singleLine = true,
                    textStyle = TextStyle(color = NF.White, fontSize = 15.sp),
                    cursorBrush = SolidColor(accent),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                    keyboardActions = KeyboardActions(onGo = {
                        val first = results.firstOrNull()
                        if (first != null) c.launch(first.key, null, null) else if (query.isNotBlank()) SystemActions.webSearch(context, query)
                    }),
                    modifier = Modifier.fillMaxWidth().focusRequester(focus),
                )
            }
            if (query.isNotEmpty()) IconButton(onClick = { query = "" }) { Icon(Icons.Outlined.Close, "Clear", tint = NF.TextDim) }
            else IconButton(onClick = { c.activity.openSettings() }) { Icon(Icons.Outlined.Settings, "NIGHTFALL settings", tint = NF.TextDim) }
        }

        if (profiles.size > 1) {
            Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ProfileChip("All", profile == null) { profile = null }
                profiles.forEach { p -> ProfileChip(p.title, profile == p) { profile = p } }
            }
        }

        LazyVerticalGrid(
            columns = GridCells.Fixed(s.drawerColumns),
            modifier = Modifier.weight(1f).fillMaxWidth().nestedScroll(closeOnPull),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(start = 8.dp, end = 8.dp, bottom = 24.dp),
        ) {
            if (query.isEmpty() && s.drawerSuggestions && suggested.isNotEmpty()) {
                item(span = { GridItemSpan(maxLineSpan) }) { SectionLabel("FREQUENT") }
                items(suggested, key = { "s-" + it.key.id }) { e -> DrawerApp(c, config, e) }
                item(span = { GridItemSpan(maxLineSpan) }) { SectionLabel("ALL APPS") }
            }
            items(results, key = { it.key.id }) { e -> DrawerApp(c, config, e) }
            if (query.isNotBlank()) {
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Column(Modifier.padding(top = 12.dp)) {
                        DrawerAction(Icons.Outlined.Language, "Search the web for “${query.trim()}”") { SystemActions.webSearch(context, query.trim()) }
                        DrawerAction(Icons.Outlined.Shop, "Search Play Store") { SystemActions.playStoreSearch(context, query.trim()) }
                    }
                }
            }
        }
        Spacer(Modifier.navigationBarsPadding())
    }
}

@Composable
private fun ProfileChip(text: String, selected: Boolean, onClick: () -> Unit) {
    FilterChip(
        selected = selected, onClick = onClick, label = { Text(text) },
        colors = FilterChipDefaults.filterChipColors(
            containerColor = NF.Graphite, labelColor = NF.TextDim,
            selectedContainerColor = NF.Graphite2, selectedLabelColor = NF.White,
        ),
        border = null,
    )
}

@Composable
private fun SectionLabel(text: String) {
    Text(text, color = LocalAccent.current, fontSize = 11.sp, letterSpacing = 2.sp, modifier = Modifier.padding(start = 12.dp, top = 14.dp, bottom = 6.dp))
}

@Composable
private fun DrawerAction(icon: androidx.compose.ui.graphics.vector.ImageVector, text: String, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, tint = NF.Silver, modifier = Modifier.size(20.dp))
        Spacer(Modifier.width(14.dp))
        Text(text, color = NF.White, fontSize = 15.sp)
    }
}

@Composable
private fun DrawerApp(c: HomeController, config: LauncherConfig, e: AppEntry) {
    var menu by remember { mutableStateOf(false) }
    val s = config.settings
    Box(Modifier.padding(vertical = 8.dp)) {
        AppTile(
            e, if (s.drawerLabels) config.renamed[e.key.id] ?: e.label else null,
            modifier = Modifier.fillMaxWidth(),
            onClick = { v, r -> c.launch(e.key, v, r) },
            onLongClick = { menu = true },
        )
        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }, containerColor = NF.Graphite, shape = RoundedCornerShape(18.dp)) {
            AppShortcuts(c, e)
            if (!s.lockLayout) {
                MenuEntry("Add to home", Icons.Outlined.AddToHomeScreen) { menu = false; c.addAppToHome(e.key); c.drawerOpen = false }
                if (s.dockEnabled && config.dock.any { it == null } && !Layout.isOnHome(config, e.key)) {
                    MenuEntry("Add to dock", Icons.Outlined.Dock) { menu = false; c.addAppToDock(e.key) }
                }
            }
            MenuEntry("App info", Icons.Outlined.Info) { menu = false; c.app.apps.openAppInfo(e.key, null) }
            MenuEntry("Hide from drawer", Icons.Outlined.VisibilityOff) { menu = false; c.hideApp(e.key) }
            if (!e.isSystem) MenuEntry("Uninstall", Icons.Outlined.Delete, danger = true) { menu = false; c.uninstall(e) }
        }
    }
}
