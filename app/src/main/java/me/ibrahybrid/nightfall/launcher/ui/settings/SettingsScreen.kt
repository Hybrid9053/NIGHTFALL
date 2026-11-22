package me.ibrahybrid.nightfall.launcher.ui.settings

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ArrowBack
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Remove
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import me.ibrahybrid.nightfall.BuildConfig
import me.ibrahybrid.nightfall.launcher.SettingsActivity
import me.ibrahybrid.nightfall.launcher.apps.AppEntry
import me.ibrahybrid.nightfall.launcher.apps.IconSpec
import me.ibrahybrid.nightfall.launcher.apps.Profile
import me.ibrahybrid.nightfall.launcher.data.Accent
import me.ibrahybrid.nightfall.launcher.data.AnimationLevel
import me.ibrahybrid.nightfall.launcher.data.AppItem
import me.ibrahybrid.nightfall.launcher.data.BackgroundMode
import me.ibrahybrid.nightfall.launcher.data.ClockFormat
import me.ibrahybrid.nightfall.launcher.data.DockStyle
import me.ibrahybrid.nightfall.launcher.data.DrawerSort
import me.ibrahybrid.nightfall.launcher.data.FolderItem
import me.ibrahybrid.nightfall.launcher.data.GestureAction
import me.ibrahybrid.nightfall.launcher.data.IconShape
import me.ibrahybrid.nightfall.launcher.data.IconStyle
import me.ibrahybrid.nightfall.launcher.data.LauncherConfig
import me.ibrahybrid.nightfall.launcher.data.LauncherSettings
import me.ibrahybrid.nightfall.launcher.data.Layout
import me.ibrahybrid.nightfall.launcher.data.WidgetItem
import me.ibrahybrid.nightfall.launcher.DefaultLayout
import me.ibrahybrid.nightfall.launcher.launcher
import me.ibrahybrid.nightfall.launcher.system.Agenda
import me.ibrahybrid.nightfall.launcher.system.Catalog
import me.ibrahybrid.nightfall.launcher.system.SystemActions
import me.ibrahybrid.nightfall.launcher.ui.theme.LocalAccent
import me.ibrahybrid.nightfall.launcher.ui.theme.NF

private enum class Page { MAIN, HIDDEN, PRODUCTIVITY, ABOUT }

@Composable
fun SettingsScreen(activity: SettingsActivity, config: LauncherConfig, tick: Int) {
    var page by remember { mutableStateOf(Page.MAIN) }
    BackHandler(page != Page.MAIN) { page = Page.MAIN }
    val store = activity.launcher.store
    val set: ((LauncherSettings) -> LauncherSettings) -> Unit = { store.updateSettings(it) }
    val s = config.settings

    Column(Modifier.fillMaxSize().background(NF.Black).statusBarsPadding()) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(start = 4.dp, end = 16.dp, top = 8.dp, bottom = 8.dp)) {
            if (page != Page.MAIN) IconButton(onClick = { page = Page.MAIN }) { Icon(Icons.Outlined.ArrowBack, "Back", tint = NF.White) }
            else Spacer(Modifier.width(12.dp))
            Text(
                when (page) { Page.MAIN -> "NIGHTFALL"; Page.HIDDEN -> "Hidden apps"; Page.PRODUCTIVITY -> "Productivity & AI"; Page.ABOUT -> "About & limitations" },
                color = NF.White, fontSize = 22.sp, letterSpacing = if (page == Page.MAIN) 4.sp else 0.sp,
            )
        }
        LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 32.dp)) {
            when (page) {
                Page.MAIN -> mainPage(activity, config, s, set, tick) { page = it }
                Page.HIDDEN -> hiddenPage(activity, config)
                Page.PRODUCTIVITY -> productivityPage(activity, config)
                Page.ABOUT -> aboutPage()
            }
            item { Spacer(Modifier.navigationBarsPadding()) }
        }
    }
}

// ---------------------------------------------------------------------------------- main

private fun LazyListScope.mainPage(
    activity: SettingsActivity, config: LauncherConfig, s: LauncherSettings,
    set: ((LauncherSettings) -> LauncherSettings) -> Unit, tick: Int, go: (Page) -> Unit,
) {
    item { DefaultHomeCard(activity, tick) }

    section("THEME")
    item { Label("Accent") }
    item { Chips(Accent.entries, s.accent, { it.title }) { v -> set { it.copy(accent = v) } } }
    item { Label("Background") }
    item { Chips(BackgroundMode.entries, s.background, { it.title }) { v -> set { it.copy(background = v) } } }
    if (s.background == BackgroundMode.DIMMED) item {
        SliderRow("Dim", s.dimAmount, 0.1f..0.85f, "${(s.dimAmount * 100).toInt()}%") { v -> set { it.copy(dimAmount = v) } }
    }
    item { ActionRow("Change wallpaper", "Opens Android's wallpaper picker") { SystemActions.openWallpaperPicker(activity) } }
    item { SwitchRow("Wallpaper moves with pages", s.wallpaperScrolling) { v -> set { it.copy(wallpaperScrolling = v) } } }

    section("ICONS")
    item { IconPreviewRow(activity) }
    item { Label("Style") }
    item { Chips(IconStyle.entries, s.iconStyle, { it.title }) { v -> set { it.copy(iconStyle = v) } } }
    if (s.iconStyle == IconStyle.MONOCHROME) item {
        Hint("Uses each app's own monochrome icon (Android 13+). Apps without one are shown desaturated on a graphite tile.")
    }
    item { Label("Shape") }
    item { Chips(IconShape.entries, s.iconShape, { it.title }) { v -> set { it.copy(iconShape = v) } } }
    item { SliderRow("Size", s.iconScale, 0.7f..1.3f, "${(s.iconScale * 100).toInt()}%") { v -> set { it.copy(iconScale = v) } } }
    item { SwitchRow("Labels on home screen", s.homeLabels) { v -> set { it.copy(homeLabels = v) } } }

    section("HOME SCREEN")
    item { StepperRow("Columns", s.columns, LauncherSettings.COLUMNS) { v -> set { it.copy(columns = v) } } }
    item { StepperRow("Rows", s.rows, LauncherSettings.ROWS) { v -> set { it.copy(rows = v) } } }
    item {
        StepperRow("Pages", config.pageCount, 1..LauncherSettings.MAX_PAGES) { v ->
            if (v > config.pageCount) activity.launcher.store.update { Layout.addPage(it) }
            else if (config.items.none { it.page == config.pageCount - 1 }) activity.launcher.store.update { Layout.removePage(it, it.pageCount - 1).first }
        }
    }
    item { Hint("To remove a page that has items on it, long-press empty space on that page › Remove page.") }
    item { StepperRow("Main page", s.defaultPage + 1, 1..config.pageCount) { v -> set { it.copy(defaultPage = v - 1) } } }
    item { SwitchRow("Page indicator", s.pageIndicator) { v -> set { it.copy(pageIndicator = v) } } }
    item { SwitchRow("Lock layout", s.lockLayout, "Prevents accidental moves and removals") { v -> set { it.copy(lockLayout = v) } } }

    section("WIDGETS")
    item { Hint("Add widgets: long-press empty space on the home screen › Widgets. Weather and calendar widgets from your apps (for example Samsung Weather or Google) are listed first.") }
    item { Label("Clock format") }
    item { Chips(ClockFormat.entries, s.clockFormat, { it.title }) { v -> set { it.copy(clockFormat = v) } } }
    item { SwitchRow("Show seconds", s.showSeconds) { v -> set { it.copy(showSeconds = v) } } }
    item {
        val granted = remember(tick) { Agenda.hasPermission(activity) }
        if (granted) ActionRow("Calendar access: allowed", "Used only by the Agenda widget. Revoke in Android settings › Apps › NIGHTFALL › Permissions") {
            activity.launcher.apps.openAppInfo(me.ibrahybrid.nightfall.launcher.data.AppKey(activity.packageName, "me.ibrahybrid.nightfall.launcher.SettingsActivity", activity.launcher.apps.mySerial), null)
        }
        else ActionRow("Connect calendar", "Lets the Agenda widget show your next events. Read-only; nothing leaves the phone.") { activity.requestCalendar() }
    }

    section("DOCK")
    item { SwitchRow("Show dock", s.dockEnabled) { v -> set { it.copy(dockEnabled = v) } } }
    if (s.dockEnabled) {
        item { StepperRow("Slots", s.dockSlots, LauncherSettings.DOCK_SLOTS) { v -> set { it.copy(dockSlots = v) } } }
        item { Label("Background") }
        item { Chips(DockStyle.entries, s.dockStyle, { it.title }) { v -> set { it.copy(dockStyle = v) } } }
        item { SwitchRow("Labels in dock", s.dockLabels) { v -> set { it.copy(dockLabels = v) } } }
    }

    section("APP DRAWER")
    item { StepperRow("Columns", s.drawerColumns, LauncherSettings.DRAWER_COLUMNS) { v -> set { it.copy(drawerColumns = v) } } }
    item { Label("Sort") }
    item { Chips(DrawerSort.entries, s.drawerSort, { it.title }) { v -> set { it.copy(drawerSort = v) } } }
    item { SwitchRow("Labels", s.drawerLabels) { v -> set { it.copy(drawerLabels = v) } } }
    item { SwitchRow("Frequent apps row", s.drawerSuggestions, "Counted on this phone only") { v -> set { it.copy(drawerSuggestions = v) } } }
    item { SwitchRow("Open keyboard with the drawer", s.drawerAutoKeyboard) { v -> set { it.copy(drawerAutoKeyboard = v) } } }
    item { SliderRow("Background", s.drawerOpacity, 0.5f..1f, "${(s.drawerOpacity * 100).toInt()}%") { v -> set { it.copy(drawerOpacity = v) } } }
    item { NavRow("Hidden apps", "${config.hidden.size} hidden") { go(Page.HIDDEN) } }

    section("ANIMATIONS")
    item { Chips(AnimationLevel.entries, s.animations, { it.title }) { v -> set { it.copy(animations = v) } } }

    section("GESTURES")
    item { GestureRow("Swipe up", s.swipeUp) { v -> set { it.copy(swipeUp = v) } } }
    item { GestureRow("Swipe down", s.swipeDown) { v -> set { it.copy(swipeDown = v) } } }
    item { GestureRow("Double-tap empty space", s.doubleTap) { v -> set { it.copy(doubleTap = v) } } }
    item { Hint("Double-tap to lock the screen is not offered: it would need an accessibility service or device-admin rights.") }

    section("MORE")
    item { NavRow("Productivity & AI shortcuts", "Claude, ChatGPT, Gemini, notes, files, study…") { go(Page.PRODUCTIVITY) } }
    item { NavRow("NIGHTFALL assistant", "Chat, memory, tasks and reminders") { me.ibrahybrid.nightfall.launcher.system.SystemActions.openAssistant(activity) } }
    item { NavRow("About & limitations", "Version ${BuildConfig.VERSION_NAME}") { go(Page.ABOUT) } }
    item { ResetRow(activity) }
}

@Composable
private fun DefaultHomeCard(activity: SettingsActivity, tick: Int) {
    val isDefault = remember(tick) { SystemActions.isDefaultHome(activity) }
    val current = remember(tick) { SystemActions.currentHomeLabel(activity) }
    val homes = remember(tick) { SystemActions.homeApps(activity) }
    val accent = LocalAccent.current
    Column(
        Modifier.fillMaxWidth().padding(vertical = 8.dp).background(NF.Graphite, RoundedCornerShape(24.dp)).padding(18.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(if (isDefault) Icons.Outlined.CheckCircle else Icons.Outlined.Home, null, tint = accent, modifier = Modifier.size(22.dp))
            Spacer(Modifier.width(10.dp))
            Text(
                if (isDefault) "NIGHTFALL is your Home app" else "Current Home app: ${current ?: "not set (Android asks)"}",
                color = NF.White, fontSize = 16.sp,
            )
        }
        Spacer(Modifier.height(8.dp))
        Text(
            "Android decides which Home app opens when you press Home. NIGHTFALL never changes this by itself. " +
                "Your other launchers stay installed, so you can switch back at any time.",
            color = NF.TextDim, fontSize = 13.sp,
        )
        if (homes.size > 1) {
            Spacer(Modifier.height(8.dp))
            Text("Installed Home apps: " + homes.joinToString(" · ") { it.first }, color = NF.TextDim, fontSize = 12.sp)
        }
        Spacer(Modifier.height(14.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Button(
                onClick = { SystemActions.openDefaultHomeSettings(activity) },
                colors = ButtonDefaults.buttonColors(containerColor = accent, contentColor = NF.Black),
            ) { Text(if (isDefault) "Switch Home app" else "Choose Home app") }
            OutlinedButton(onClick = { activity.previewHome() }) { Text("Preview", color = NF.White) }
        }
    }
}

@Composable
private fun IconPreviewRow(activity: SettingsActivity) {
    val apps by activity.launcher.apps.apps.collectAsStateWithLifecycle()
    val s = activity.launcher.store.value.settings
    val density = LocalDensity.current
    val accent = LocalAccent.current
    val sizeDp = 48.dp * s.iconScale
    val spec = with(density) {
        IconSpec(s.iconStyle, s.iconShape, android.graphics.Color.argb(accent.alpha, accent.red, accent.green, accent.blue), sizeDp.roundToPx())
    }
    val sample = remember(apps) {
        val preferred = listOf("com.anthropic.claude", "com.android.chrome", "com.google.android.apps.bard", "com.sec.android.app.camera", "com.android.settings", "com.openai.chatgpt")
        (preferred.mapNotNull { p -> apps.firstOrNull { it.key.pkg == p } } + apps).distinctBy { it.key.pkg }.take(5)
    }
    Row(
        Modifier.fillMaxWidth().padding(vertical = 8.dp).background(NF.Graphite, RoundedCornerShape(20.dp)).padding(14.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
    ) {
        sample.forEach { e ->
            val bmp = remember(e, spec) { activity.launcher.icons.appIcon(e, spec) }
            Image(bmp, e.label, Modifier.size(sizeDp))
        }
    }
}

@Composable
private fun ResetRow(activity: SettingsActivity) {
    var confirm by remember { mutableStateOf(false) }
    ActionRow("Reset home layout", "Back to the starting layout. Settings are kept.") { confirm = true }
    if (confirm) AlertDialog(
        onDismissRequest = { confirm = false },
        containerColor = NF.Graphite,
        title = { Text("Reset the home layout?", color = NF.White) },
        text = { Text("Pages, folders, the dock and widgets go back to the starting layout. Apps are not affected.", color = NF.TextDim) },
        confirmButton = {
            TextButton({
                confirm = false
                val app = activity.launcher
                val c = app.store.value
                (c.items.map { it.item } + c.dock).filterIsInstance<WidgetItem>().forEach { app.widgets.delete(it.appWidgetId) }
                app.store.update { DefaultLayout.build(activity, it.copy(items = emptyList(), dock = emptyList()), app.apps.apps.value) }
            }) { Text("Reset", color = NF.Danger) }
        },
        dismissButton = { TextButton({ confirm = false }) { Text("Cancel", color = NF.TextDim) } },
    )
}

// ---------------------------------------------------------------------------------- hidden apps

private fun LazyListScope.hiddenPage(activity: SettingsActivity, config: LauncherConfig) {
    val apps = activity.launcher.apps.apps.value
    val hidden = apps.filter { it.key.id in config.hidden }
    if (hidden.isEmpty()) item { Hint("No hidden apps. Long-press an app in the drawer › Hide from drawer.") }
    items(hidden, key = { it.key.id }) { e ->
        AppRow(activity, e, trailing = {
            TextButton({ activity.launcher.store.update { it.copy(hidden = it.hidden - e.key.id) } }) {
                Icon(Icons.Outlined.Visibility, null, tint = LocalAccent.current, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp)); Text("Show", color = LocalAccent.current)
            }
        })
    }
    item { Hint("Hiding only removes an app from the NIGHTFALL drawer. It stays installed and visible in One UI Home and Android settings.") }
}

// ---------------------------------------------------------------------------------- productivity

private fun LazyListScope.productivityPage(activity: SettingsActivity, config: LauncherConfig) {
    item {
        Hint("Shortcuts to apps you already have. The home screen stores no accounts or API keys and makes no network requests. Apps that aren't installed link to their Play Store page.")
    }
    val apps = activity.launcher.apps.apps.value.filter { it.profile == Profile.PERSONAL }
    for (cat in Catalog.categories) {
        val installed = cat.apps.mapNotNull { k -> apps.firstOrNull { it.key.pkg == k.pkg } }
        section(cat.title.uppercase())
        if (installed.size >= 2) item {
            ActionRow("Add “${cat.folderName}” folder to home", "${installed.size} installed apps in one folder") {
                val store = activity.launcher.store
                val r = Layout.addToHome(store.value, FolderItem(Layout.newId(), cat.folderName, installed.map { it.key }), 1, 1, 0)
                if (r != null) { store.update { r.first }; toast(activity, "Folder added to page ${r.second + 1}") } else toast(activity, "Home screen is full")
            }
        }
        items(cat.apps, key = { cat.id + it.pkg }) { k ->
            val e = installed.firstOrNull { it.key.pkg == k.pkg }
            if (e != null) {
                val onHome = Layout.isOnHome(config, e.key)
                AppRow(activity, e, trailing = {
                    if (onHome) Text("On home", color = NF.TextDim, fontSize = 13.sp, modifier = Modifier.padding(end = 12.dp))
                    else TextButton({
                        val store = activity.launcher.store
                        val r = Layout.addToHome(store.value, AppItem(Layout.newId(), e.key), 1, 1, 0)
                        if (r != null) store.update { r.first } else toast(activity, "Home screen is full")
                    }) { Text("Add", color = LocalAccent.current) }
                })
            } else {
                Row(
                    Modifier.fillMaxWidth().clickable { SystemActions.playStorePage(activity, k.pkg) }.padding(vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(40.dp).border(1.dp, NF.Outline, RoundedCornerShape(12.dp)))
                    Spacer(Modifier.width(14.dp))
                    Text(k.name, color = NF.TextDim, fontSize = 15.sp, modifier = Modifier.weight(1f))
                    Text("Not installed", color = NF.TextDim, fontSize = 12.sp)
                }
            }
        }
        if (cat.id == "dev") item { ActionRow("Open Developer options", "Android's own developer settings (if enabled)") { SystemActions.openDeveloperOptions(activity) } }
    }
}

private fun toast(activity: SettingsActivity, msg: String) = android.widget.Toast.makeText(activity, msg, android.widget.Toast.LENGTH_SHORT).show()

// ---------------------------------------------------------------------------------- about

private fun LazyListScope.aboutPage() {
    item {
        Text("NIGHTFALL ${BuildConfig.VERSION_NAME} · Home screen", color = NF.White, fontSize = 16.sp, modifier = Modifier.padding(vertical = 8.dp))
    }
    section("WHAT NIGHTFALL CONTROLS")
    item { Hint("Home screen pages, dock, app drawer, folders, icons, widgets on the home screen, gestures on the home screen.") }
    section("WHAT STAYS ANDROID / ONE UI")
    listOf(
        "Notification shade and Quick Settings: NIGHTFALL can only pull the shade down (swipe-down gesture).",
        "Lock screen and its security: unchanged.",
        "Status bar and navigation bar: unchanged; NIGHTFALL draws behind them with light icons.",
        "Recent apps screen and the back/home gesture animations: provided by Android/One UI for third-party launchers.",
        "System settings and default apps: NIGHTFALL only opens Android's own screens; you make the choice.",
        "App shortcuts (long-press actions like “New chat”) appear only while NIGHTFALL is the default Home app — Android's rule.",
        "Locking the screen by double-tap would need accessibility or device-admin rights, so it isn't offered.",
        "Samsung Secure Folder apps are not shown (Samsung doesn't expose them to other launchers).",
    ).forEach { t -> item { Bullet(t) } }
    section("PRIVACY")
    item { Hint("The home screen makes no network requests. Layout, settings and app-usage counts stay in NIGHTFALL's private storage on the phone. Calendar access is optional and read-only. Only the NIGHTFALL assistant goes online, and only when you chat with Claude or set a weather city.") }
    section("SWITCHING BACK")
    item { Hint("Settings › Apps › Choose default apps › Home app › One UI Home. Or: this screen › Switch Home app. Uninstalling NIGHTFALL also returns you to One UI Home.") }
}

// ---------------------------------------------------------------------------------- building blocks

private fun LazyListScope.section(title: String) {
    item { Text(title, color = LocalAccent.current, fontSize = 11.sp, letterSpacing = 2.sp, modifier = Modifier.padding(top = 26.dp, bottom = 6.dp)) }
}

@Composable private fun Label(text: String) = Text(text, color = NF.White, fontSize = 15.sp, modifier = Modifier.padding(top = 10.dp, bottom = 4.dp))
@Composable private fun Hint(text: String) = Text(text, color = NF.TextDim, fontSize = 13.sp, modifier = Modifier.padding(vertical = 6.dp))

@Composable
private fun Bullet(text: String) {
    Row(Modifier.padding(vertical = 4.dp)) {
        Box(Modifier.padding(top = 7.dp).size(4.dp).background(NF.Silver, CircleShape))
        Spacer(Modifier.width(10.dp))
        Text(text, color = NF.TextDim, fontSize = 13.sp)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun <T> Chips(options: List<T>, selected: T, label: (T) -> String, onSelect: (T) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { o ->
            FilterChip(
                selected = o == selected, onClick = { onSelect(o) }, label = { Text(label(o)) },
                colors = FilterChipDefaults.filterChipColors(
                    containerColor = NF.Graphite, labelColor = NF.TextDim,
                    selectedContainerColor = NF.Graphite2, selectedLabelColor = NF.White,
                ),
                border = FilterChipDefaults.filterChipBorder(
                    enabled = true, selected = o == selected,
                    borderColor = NF.Graphite2, selectedBorderColor = LocalAccent.current,
                ),
            )
        }
    }
}

@Composable
private fun SwitchRow(title: String, checked: Boolean, subtitle: String? = null, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().clickable { onChange(!checked) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, color = NF.White, fontSize = 15.sp)
            if (subtitle != null) Text(subtitle, color = NF.TextDim, fontSize = 12.sp)
        }
        Switch(
            checked, onChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = NF.Black, checkedTrackColor = LocalAccent.current,
                uncheckedThumbColor = NF.TextDim, uncheckedTrackColor = NF.Graphite, uncheckedBorderColor = NF.Outline,
            ),
        )
    }
}

@Composable
private fun SliderRow(title: String, value: Float, range: ClosedFloatingPointRange<Float>, valueLabel: String, onChange: (Float) -> Unit) {
    Column(Modifier.padding(vertical = 4.dp)) {
        Row { Text(title, color = NF.White, fontSize = 15.sp, modifier = Modifier.weight(1f)); Text(valueLabel, color = NF.TextDim, fontSize = 13.sp) }
        Slider(
            value, onChange, valueRange = range,
            colors = SliderDefaults.colors(thumbColor = LocalAccent.current, activeTrackColor = LocalAccent.current, inactiveTrackColor = NF.Graphite2),
        )
    }
}

@Composable
private fun StepperRow(title: String, value: Int, range: IntRange, onChange: (Int) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, color = NF.White, fontSize = 15.sp, modifier = Modifier.weight(1f))
        IconButton(onClick = { if (value > range.first) onChange(value - 1) }, enabled = value > range.first) {
            Icon(Icons.Outlined.Remove, "Less", tint = if (value > range.first) NF.Silver else NF.Outline)
        }
        Text("$value", color = NF.White, fontSize = 17.sp, modifier = Modifier.width(26.dp))
        IconButton(onClick = { if (value < range.last) onChange(value + 1) }, enabled = value < range.last) {
            Icon(Icons.Outlined.Add, "More", tint = if (value < range.last) NF.Silver else NF.Outline)
        }
    }
}

@Composable
private fun ActionRow(title: String, subtitle: String?, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, color = NF.White, fontSize = 15.sp)
            if (subtitle != null) Text(subtitle, color = NF.TextDim, fontSize = 12.sp)
        }
        Icon(Icons.Outlined.ChevronRight, null, tint = NF.TextDim)
    }
}

@Composable private fun NavRow(title: String, subtitle: String, onClick: () -> Unit) = ActionRow(title, subtitle, onClick)

@Composable
private fun GestureRow(title: String, value: GestureAction, onChange: (GestureAction) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        ActionRow(title, value.title) { open = true }
        DropdownMenu(open, { open = false }, containerColor = NF.Graphite) {
            GestureAction.entries.forEach { a ->
                DropdownMenuItem(text = { Text(a.title, color = if (a == value) LocalAccent.current else NF.White) }, onClick = { open = false; onChange(a) })
            }
        }
    }
}

@Composable
private fun AppRow(activity: SettingsActivity, e: AppEntry, trailing: @Composable () -> Unit) {
    val density = LocalDensity.current
    val s = activity.launcher.store.value.settings
    val accent = LocalAccent.current
    val spec = with(density) { IconSpec(s.iconStyle, s.iconShape, android.graphics.Color.argb(accent.alpha, accent.red, accent.green, accent.blue), 40.dp.roundToPx()) }
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        val bmp = remember(e, spec) { activity.launcher.icons.appIcon(e, spec) }
        Image(bmp, null, Modifier.size(40.dp))
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(e.label, color = NF.White, fontSize = 15.sp)
            if (e.profile != Profile.PERSONAL) Text(e.profile.title, color = NF.TextDim, fontSize = 12.sp)
        }
        trailing()
    }
}

