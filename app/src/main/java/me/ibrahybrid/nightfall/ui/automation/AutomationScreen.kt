package me.ibrahybrid.nightfall.ui.automation

import android.content.Intent
import android.provider.Settings as AndroidSettings
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.automation.AutomationCatalog
import me.ibrahybrid.nightfall.core.automation.AutomationSpec
import me.ibrahybrid.nightfall.core.reminders.Notifications
import me.ibrahybrid.nightfall.ui.DateTimePickerDialog
import me.ibrahybrid.nightfall.ui.NfActions
import me.ibrahybrid.nightfall.ui.components.*
import me.ibrahybrid.nightfall.ui.theme.Nf
import java.util.Calendar

@Composable
fun AutomationScreen(actions: NfActions, onBack: () -> Unit) {
    val context = LocalContext.current
    val c = context.container
    val s by c.settings.flow.collectAsState(initial = null)
    val scope = rememberCoroutineScope()
    var pending by remember { mutableStateOf<Pair<AutomationSpec, () -> Unit>?>(null) }
    var timeFor by remember { mutableStateOf<String?>(null) }
    val notifLauncher = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.RequestPermission()) { }
    val settings = s ?: return

    fun applyAfter(block: suspend () -> Unit) = scope.launch {
        block(); c.automation.apply(c.settings.current())
        if (!Notifications.canPost(context)) notifLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
    }

    fun toggle(spec: AutomationSpec, enabled: Boolean, enable: suspend () -> Unit, disable: suspend () -> Unit) {
        if (enabled) scope.launch { disable(); c.automation.apply(c.settings.current()) }
        else pending = spec to { applyAfter(enable) }
    }

    LazyColumn(Modifier.fillMaxSize().background(Nf.Black).statusBarsPadding(), contentPadding = PaddingValues(Nf.pad), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onBack) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back", tint = Nf.Platinum) }
                Text("Automations", style = MaterialTheme.typography.headlineMedium, color = Nf.White)
            }
            Text("All off by default. Each one explains what it does before you turn it on. None of them change your phone's settings.",
                style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft, modifier = Modifier.padding(start = 12.dp))
        }
        item {
            AutoCard(AutomationCatalog.morning, settings.autoMorning, "%02d:%02d".format(settings.morningMinutes / 60, settings.morningMinutes % 60), { timeFor = "morning" }) {
                toggle(AutomationCatalog.morning, settings.autoMorning, { c.settings.setMorning(true, settings.morningMinutes) }, { c.settings.setMorning(false, settings.morningMinutes) })
            }
        }
        item {
            AutoCard(AutomationCatalog.evening, settings.autoEvening, "%02d:%02d".format(settings.eveningMinutes / 60, settings.eveningMinutes % 60), { timeFor = "evening" }) {
                toggle(AutomationCatalog.evening, settings.autoEvening, { c.settings.setEvening(true, settings.eveningMinutes) }, { c.settings.setEvening(false, settings.eveningMinutes) })
            }
        }
        item {
            AutoCard(AutomationCatalog.battery, settings.autoBatteryCare, null, null) {
                toggle(AutomationCatalog.battery, settings.autoBatteryCare, { c.settings.setBatteryCare(true) }, { c.settings.setBatteryCare(false) })
            }
        }
        item {
            AutoCard(AutomationCatalog.storage, settings.autoStorageWatch, null, null) {
                toggle(AutomationCatalog.storage, settings.autoStorageWatch, { c.settings.setStorageWatch(true) }, { c.settings.setStorageWatch(false) })
            }
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Focus & routines")
                Text("Focus modes are controlled by One UI. NIGHTFALL opens the page so you can choose; it won't toggle Do Not Disturb by itself.",
                    style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GhostButton("Modes & DND", { runCatching { context.startActivity(Intent("android.settings.ZEN_MODE_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } }, icon = Icons.Outlined.DoNotDisturbOn)
                    GhostButton("Routines", { actions.navigate("life?tab=3") }, icon = Icons.Outlined.Repeat)
                }
            }
        }
    }

    pending?.let { (spec, go) ->
        AlertDialog(
            onDismissRequest = { pending = null }, containerColor = Nf.Card,
            title = { Text("Turn on ${spec.title}?") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Explain("What changes", spec.what); Explain("Why", spec.why); Explain("Permissions", spec.permissions)
                    Explain("Risks", spec.risks); Explain("How to undo", spec.undo)
                }
            },
            confirmButton = { TextButton({ go(); pending = null }) { Text("Turn on", color = Nf.Platinum) } },
            dismissButton = { TextButton({ pending = null }) { Text("Not now", color = Nf.TextSoft) } },
        )
    }
    timeFor?.let { kind ->
        val minutes = if (kind == "morning") settings.morningMinutes else settings.eveningMinutes
        val initial = Calendar.getInstance().apply { set(Calendar.HOUR_OF_DAY, minutes / 60); set(Calendar.MINUTE, minutes % 60) }.timeInMillis
        DateTimePickerDialog(initial, onDismiss = { timeFor = null }) { picked ->
            val cal = Calendar.getInstance().apply { timeInMillis = picked }
            val m = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
            scope.launch {
                if (kind == "morning") c.settings.setMorning(settings.autoMorning, m) else c.settings.setEvening(settings.autoEvening, m)
                c.automation.apply(c.settings.current())
            }
            timeFor = null
        }
    }
}

@Composable
private fun Explain(k: String, v: String) {
    Column {
        Text(k.uppercase(), style = MaterialTheme.typography.labelSmall, color = Nf.TextMuted)
        Text(v, style = MaterialTheme.typography.bodyMedium, color = Nf.Platinum)
    }
}

@Composable
private fun AutoCard(spec: AutomationSpec, enabled: Boolean, time: String?, onTime: (() -> Unit)?, onToggle: () -> Unit) {
    NfCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(spec.title, style = MaterialTheme.typography.titleMedium, color = Nf.White)
                Text(spec.what, style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
            }
            Spacer(Modifier.width(12.dp))
            Switch(enabled, { onToggle() }, colors = nfSwitchColors())
        }
        if (time != null && onTime != null) TextButton(onTime, contentPadding = PaddingValues(0.dp)) { Text("At $time · change", color = Nf.Silver) }
    }
}
