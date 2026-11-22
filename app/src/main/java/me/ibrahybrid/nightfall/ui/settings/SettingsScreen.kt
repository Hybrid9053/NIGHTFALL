package me.ibrahybrid.nightfall.ui.settings

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.provider.Settings as AndroidSettings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import me.ibrahybrid.nightfall.AppContainer
import me.ibrahybrid.nightfall.BuildConfig
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.data.ClaudeModel
import me.ibrahybrid.nightfall.core.data.Effort
import me.ibrahybrid.nightfall.core.device.AppEntry
import me.ibrahybrid.nightfall.core.device.AppsRepository
import me.ibrahybrid.nightfall.core.reminders.Notifications
import me.ibrahybrid.nightfall.ui.ConfirmDialog
import me.ibrahybrid.nightfall.ui.NfActions
import me.ibrahybrid.nightfall.ui.components.*
import me.ibrahybrid.nightfall.ui.theme.Nf

data class PermStatus(val notifications: Boolean, val exact: Boolean, val calendar: Boolean, val usage: Boolean)

class SettingsViewModel(private val c: AppContainer) : ViewModel() {
    val settings = c.settings.flow.stateIn(viewModelScope, SharingStarted.Eagerly, null)
    val keyHint = MutableStateFlow<String?>(null)
    val perms = MutableStateFlow(PermStatus(false, false, false, false))
    val cityStatus = MutableStateFlow<String?>(null)
    val apps = MutableStateFlow<List<AppEntry>>(emptyList())

    fun refresh(ctx: android.content.Context) = viewModelScope.launch {
        keyHint.value = withContext(Dispatchers.IO) { c.claude.keyHint() }
        perms.value = PermStatus(Notifications.canPost(ctx), c.reminders.canExact(), c.calendar.hasPermission(), c.apps.hasUsageAccess())
    }
    fun loadApps() = viewModelScope.launch { if (apps.value.isEmpty()) apps.value = withContext(Dispatchers.IO) { c.apps.launchable() } }
    fun setKey(k: String?) = viewModelScope.launch { withContext(Dispatchers.IO) { c.claude.setKey(k) }; keyHint.value = withContext(Dispatchers.IO) { c.claude.keyHint() } }
    fun setName(n: String) = viewModelScope.launch { c.settings.setName(n) }
    fun setModel(m: ClaudeModel) = viewModelScope.launch { c.settings.setModel(m) }
    fun setEffort(e: Effort) = viewModelScope.launch { c.settings.setEffort(e) }
    fun setShareMemory(v: Boolean) = viewModelScope.launch { c.settings.setShareMemory(v) }
    fun setShareAgenda(v: Boolean) = viewModelScope.launch { c.settings.setShareAgenda(v) }
    fun setSpeak(v: Boolean) = viewModelScope.launch { c.settings.setSpeakReplies(v) }
    fun setQuickApps(p: List<String>) = viewModelScope.launch { c.settings.setQuickApps(p) }
    fun setCity(q: String) = viewModelScope.launch {
        if (q.isBlank()) { c.settings.setCity("", "", null, null); cityStatus.value = "Weather off"; return@launch }
        cityStatus.value = "Looking up…"
        runCatching { c.weather.geocode(q) }
            .onSuccess { p -> if (p == null) cityStatus.value = "City not found" else { c.settings.setCity(q, p.label, p.lat, p.lon); cityStatus.value = "Set to ${p.label}" } }
            .onFailure { cityStatus.value = "Couldn't reach the weather service" }
    }
    fun eraseAll() = viewModelScope.launch { c.repo.eraseEverything() }
}

@Composable
fun SettingsScreen(actions: NfActions, onBack: () -> Unit) {
    val context = LocalContext.current
    val c = context.container
    val vm: SettingsViewModel = viewModel { SettingsViewModel(c) }
    val s by vm.settings.collectAsState()
    val keyHint by vm.keyHint.collectAsState()
    val perms by vm.perms.collectAsState()
    val cityStatus by vm.cityStatus.collectAsState()
    var keyInput by remember { mutableStateOf("") }
    var confirmRemoveKey by remember { mutableStateOf(false) }
    var confirmErase by remember { mutableStateOf(false) }
    var pickApps by remember { mutableStateOf(false) }
    LifecycleResumeEffect(Unit) { vm.refresh(context); onPauseOrDispose { } }
    val notifLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { vm.refresh(context) }
    val calLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { vm.refresh(context) }
    val settings = s ?: return

    LazyColumn(Modifier.fillMaxSize().background(Nf.Black).statusBarsPadding(), contentPadding = PaddingValues(Nf.pad), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onBack) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back", tint = Nf.Platinum) }
                Text("Settings", style = MaterialTheme.typography.headlineMedium, color = Nf.White)
            }
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("You")
                var name by remember(settings.userName) { mutableStateOf(settings.userName) }
                OutlinedTextField(name, { name = it }, label = { Text("Name") }, singleLine = true, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors(),
                    trailingIcon = { if (name != settings.userName) TextButton({ vm.setName(name) }) { Text("Save", color = Nf.Platinum) } })
                Spacer(Modifier.height(10.dp))
                var city by remember(settings.city) { mutableStateOf(settings.city) }
                OutlinedTextField(city, { city = it }, label = { Text("City for weather (e.g. Zanzibar)") }, singleLine = true, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors(),
                    trailingIcon = { if (city != settings.city) TextButton({ vm.setCity(city) }) { Text("Set", color = Nf.Platinum) } })
                Text(cityStatus ?: (if (settings.cityLabel.isNotBlank()) "Weather for ${settings.cityLabel} via Open-Meteo (no GPS used)" else "Weather is off"),
                    style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted, modifier = Modifier.padding(top = 4.dp))
            }
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Claude")
                if (keyHint != null) {
                    NfListRow("API key ••••$keyHint", "Encrypted with Android Keystore", leading = { IconBubble(Icons.Outlined.Key, size = 32.dp) },
                        trailing = { TextButton({ confirmRemoveKey = true }) { Text("Remove", color = Nf.Alert) } })
                } else {
                    Text("Paste an API key from console.anthropic.com › API keys. Usage is billed to your Anthropic account, separately from a Claude.ai subscription.",
                        style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(keyInput, { keyInput = it }, label = { Text("sk-ant-…") }, singleLine = true, visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors())
                    Spacer(Modifier.height(8.dp))
                    SilverButton("Save key", { vm.setKey(keyInput); keyInput = "" }, enabled = keyInput.trim().startsWith("sk-ant-"))
                }
                Spacer(Modifier.height(12.dp))
                Text("Model", style = MaterialTheme.typography.titleSmall, color = Nf.Platinum)
                ClaudeModel.entries.forEach { m ->
                    Row(Modifier.fillMaxWidth().clickable { vm.setModel(m) }.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        RadioButton(settings.model == m, { vm.setModel(m) }, colors = RadioButtonDefaults.colors(selectedColor = Nf.Platinum, unselectedColor = Nf.TextMuted))
                        Column { Text(m.label, color = Nf.White); Text(m.price, style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted) }
                    }
                }
                Spacer(Modifier.height(8.dp))
                Text("Response depth", style = MaterialTheme.typography.titleSmall, color = Nf.Platinum)
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { Effort.entries.forEach { e -> NfChip(e.label, settings.effort == e, { vm.setEffort(e) }) } }
            }
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Privacy")
                ToggleRow("Share marked memories with Claude", "Off by default. Only memories you flag “Claude may use this” are included, and only in chats.", settings.shareMemoryWithAi, vm::setShareMemory)
                ToggleRow("Include tasks & events in “Plan with Claude”", "When off, the plan request contains only weather and a generic ask.", settings.shareAgendaWithAi, vm::setShareAgenda)
                ToggleRow("Speak replies aloud", "Uses the phone's on-device text-to-speech.", settings.speakReplies, vm::setSpeak)
                Spacer(Modifier.height(6.dp))
                Text("NIGHTFALL never reads your messages, contacts, photos or files, and has no microphone permission: voice uses the system speech dialog only when you tap the mic.",
                    style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted)
            }
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Permissions (all optional)")
                PermRow("Notifications", "For reminders and automations", perms.notifications) { notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
                PermRow("Alarms & reminders", "Exact reminder times", perms.exact) {
                    context.startActivity(Intent(AndroidSettings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")))
                }
                PermRow("Calendar (read)", "Show personal events on Home", perms.calendar) { calLauncher.launch(Manifest.permission.READ_CALENDAR) }
                PermRow("Usage access", "Suggest your most-used apps", perms.usage) { context.startActivity(AppsRepository.usageAccessIntent()) }
                Text("Each button opens Android's own permission screen. You can revoke any of these later in Settings › Apps › NIGHTFALL.", style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted)
            }
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Home")
                NfListRow("Home screen", "Use NIGHTFALL as your phone's home screen: layout, widgets, icons, gestures", leading = { IconBubble(Icons.Outlined.Home, size = 32.dp) },
                    onClick = { context.startActivity(Intent(context, me.ibrahybrid.nightfall.launcher.SettingsActivity::class.java)) })
                NfListRow("Quick apps", if (settings.quickApps.isEmpty()) "Automatic" else "${settings.quickApps.size} chosen", leading = { IconBubble(Icons.Outlined.Apps, size = 32.dp) },
                    onClick = { vm.loadApps(); pickApps = true })
                NfListRow("Automations", "Morning briefing, evening review, battery & storage watch", leading = { IconBubble(Icons.Outlined.Bolt, size = 32.dp) }, onClick = { actions.navigate("automations") })
            }
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Data")
                Text("Everything is stored only on this phone, encrypted. Uninstalling NIGHTFALL deletes all of it.", style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                TextButton({ confirmErase = true }, contentPadding = PaddingValues(0.dp)) { Text("Erase all NIGHTFALL data", color = Nf.Alert) }
            }
        }
        item {
            Column(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                NightfallWordmark()
                Text("Version ${BuildConfig.VERSION_NAME}", style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted, modifier = Modifier.padding(top = 6.dp))
            }
        }
    }

    if (confirmRemoveKey) ConfirmDialog("Remove API key?", "Claude chat inside NIGHTFALL will stop working until you add a key again.", "Remove", { confirmRemoveKey = false }, destructive = true) {
        vm.setKey(null); confirmRemoveKey = false
    }
    if (confirmErase) ConfirmDialog("Erase everything?", "Deletes all tasks, notes, memories, reminders and chats from NIGHTFALL. Your settings and API key stay. This can't be undone.", "Erase", { confirmErase = false }, destructive = true) {
        vm.eraseAll(); confirmErase = false; actions.toast("All NIGHTFALL data erased.")
    }
    if (pickApps) {
        val apps by vm.apps.collectAsState()
        val chosen = remember { mutableStateListOf<String>().apply { addAll(settings.quickApps) } }
        AlertDialog(
            onDismissRequest = { pickApps = false }, containerColor = Nf.Card,
            title = { Text("Quick apps (up to 8)") },
            text = {
                LazyColumn(Modifier.heightIn(max = 420.dp)) {
                    items(apps, key = { it.packageName }) { a ->
                        Row(Modifier.fillMaxWidth().clickable {
                            if (a.packageName in chosen) chosen.remove(a.packageName) else if (chosen.size < 8) chosen.add(a.packageName)
                        }.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            a.icon?.let { Image(it, null, Modifier.size(32.dp)) }
                            Spacer(Modifier.width(12.dp))
                            Text(a.label, Modifier.weight(1f), color = Nf.White)
                            Checkbox(a.packageName in chosen, null, colors = CheckboxDefaults.colors(checkedColor = Nf.Platinum, checkmarkColor = Nf.Black))
                        }
                    }
                }
            },
            confirmButton = { TextButton({ vm.setQuickApps(chosen.toList()); pickApps = false }) { Text("Save", color = Nf.Platinum) } },
            dismissButton = { TextButton({ vm.setQuickApps(emptyList()); pickApps = false }) { Text("Automatic", color = Nf.TextSoft) } },
        )
    }
}

@Composable
private fun ToggleRow(title: String, detail: String, value: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge, color = Nf.White)
            Text(detail, style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted)
        }
        Spacer(Modifier.width(12.dp))
        Switch(value, onChange, colors = nfSwitchColors())
    }
}

@Composable
private fun PermRow(title: String, detail: String, granted: Boolean, onGrant: () -> Unit) {
    NfListRow(title, detail, trailing = {
        if (granted) Text("Allowed", style = MaterialTheme.typography.labelLarge, color = Nf.Silver)
        else TextButton(onGrant) { Text("Allow…", color = Nf.Platinum) }
    })
}
