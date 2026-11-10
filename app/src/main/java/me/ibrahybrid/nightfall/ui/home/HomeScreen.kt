package me.ibrahybrid.nightfall.ui.home

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.briefing.BriefingBuilder
import me.ibrahybrid.nightfall.core.briefing.BriefingInput
import me.ibrahybrid.nightfall.core.device.asGb
import me.ibrahybrid.nightfall.ui.CaptureKind
import me.ibrahybrid.nightfall.ui.NfActions
import me.ibrahybrid.nightfall.ui.components.*
import me.ibrahybrid.nightfall.ui.theme.Nf
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun HomeScreen(actions: NfActions) {
    val c = LocalContext.current.container
    val vm: HomeViewModel = viewModel { HomeViewModel(c) }
    val s by vm.state.collectAsState()
    val hits by vm.search.collectAsState()
    var query by remember { mutableStateOf("") }
    val calendarPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { vm.refresh() }
    LifecycleResumeEffect(Unit) { vm.refresh(); onPauseOrDispose { } }

    LazyColumn(
        Modifier.fillMaxSize().background(Nf.Black).statusBarsPadding(),
        contentPadding = PaddingValues(horizontal = Nf.pad, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                NightfallWordmark(Modifier.weight(1f))
                IconButton({ actions.navigate("automations") }) { Icon(Icons.Outlined.Bolt, "Automations", tint = Nf.Silver) }
                IconButton({ actions.navigate("settings") }) { Icon(Icons.Outlined.Settings, "Settings", tint = Nf.Silver) }
            }
        }
        // Clock + greeting
        item {
            Column(Modifier.padding(top = 8.dp, bottom = 4.dp)) {
                Text(SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(s.now)), style = MaterialTheme.typography.displayLarge, color = Nf.White)
                val name = s.settings.userName
                Text(BriefingBuilder.greeting(s.now) + if (name.isNotBlank()) ", $name" else "", style = MaterialTheme.typography.headlineSmall, color = Nf.Platinum)
                Text(SimpleDateFormat("EEEE, d MMMM", Locale.getDefault()).format(Date(s.now)), style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft)
                Spacer(Modifier.height(8.dp))
                when {
                    s.weather != null -> Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.WbTwilight, null, tint = Nf.Silver, modifier = Modifier.size(16.dp)); Spacer(Modifier.width(6.dp))
                        Text("${s.weather!!.tempC.toInt()}° · ${s.weather!!.description} · ${s.settings.cityLabel.substringBefore(',')}", style = MaterialTheme.typography.bodyMedium, color = Nf.Silver)
                    }
                    s.weatherError != null -> Text(s.weatherError!!, style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted)
                    else -> Text("Set your city in Settings for weather", style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted, modifier = Modifier.clickable { actions.navigate("settings") })
                }
            }
        }
        if (!s.settings.onboarded) item { OnboardingCard { vm.setName(it) } }
        // Ask / search bar
        item {
            AskBar(query, onChange = { query = it; vm.search(it) }, onSubmit = { if (query.isNotBlank()) { actions.runText(query); query = ""; vm.search("") } }, onVoice = actions.voice)
            AnimatedVisibility(hits.isNotEmpty() && query.isNotBlank()) {
                NfCard(Modifier.fillMaxWidth().padding(top = 8.dp)) {
                    hits.forEach { h -> NfListRow(h.title, "${h.kind} · ${h.detail}") }
                }
            }
        }
        // Daily intelligence
        item {
            val input = BriefingInput(s.settings.userName, s.now, s.tasks, s.events, s.reminders, s.weather, s.device)
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Today's briefing")
                Spacer(Modifier.height(10.dp))
                BriefingBuilder.lines(input).forEach { line ->
                    Row(Modifier.padding(vertical = 3.dp)) {
                        Text("—", color = Nf.TextMuted, modifier = Modifier.width(20.dp))
                        Text(line, style = MaterialTheme.typography.bodyMedium, color = Nf.Platinum)
                    }
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GhostButton("Read aloud", { actions.runText("briefing") }, icon = Icons.Outlined.VolumeUp)
                    GhostButton("Plan with Claude", {
                        actions.ask(BriefingBuilder.aiPrompt(input, includeAgenda = s.settings.shareAgendaWithAi))
                    }, icon = Icons.Outlined.AutoAwesome)
                }
            }
        }
        // Calendar
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Upcoming")
                Spacer(Modifier.height(6.dp))
                when {
                    !s.calendarConnected -> {
                        EmptyHint("Connect your personal calendar to see events here. Work-profile calendars stay private to your employer's policy.")
                        GhostButton("Connect calendar", { calendarPermission.launch(Manifest.permission.READ_CALENDAR) }, icon = Icons.Outlined.CalendarMonth)
                    }
                    s.events.isEmpty() -> EmptyHint("Nothing scheduled in the next 36 hours.")
                    else -> {
                        val tf = SimpleDateFormat("EEE HH:mm", Locale.getDefault())
                        s.events.take(4).forEach { e ->
                            NfListRow(e.title, (if (e.allDay) "All day" else tf.format(Date(e.begin))) + (e.location?.takeIf { it.isNotBlank() }?.let { " · $it" } ?: ""),
                                leading = { IconBubble(Icons.Outlined.Event, size = 32.dp) })
                        }
                    }
                }
            }
        }
        // Tasks
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Important tasks") { TextButton({ actions.capture(CaptureKind.TASK, "") }) { Text("+ Add", color = Nf.Silver) } }
                if (s.tasks.isEmpty()) EmptyHint("No open tasks.")
                s.tasks.take(4).forEach { t ->
                    NfListRow(
                        t.title, if (t.important) "Important" else null,
                        leading = {
                            Box(Modifier.size(22.dp).clip(CircleShape).border(1.2.dp, Nf.Silver, CircleShape).clickable { vm.toggle(t) })
                        },
                        onClick = { actions.navigate("life?tab=1") },
                    )
                }
            }
        }
        // Notes
        item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Quick notes") { TextButton({ actions.capture(CaptureKind.NOTE, "") }) { Text("+ Note", color = Nf.Silver) } }
                if (s.notes.isEmpty()) EmptyHint("Capture a thought. It stays encrypted on this phone.")
                s.notes.forEach { n -> NfListRow(n.title, n.body.takeIf { it != n.title }?.take(90), onClick = { actions.navigate("life?tab=2") }) }
            }
        }
        // Device
        item {
            s.device?.let { d ->
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    NfCard(Modifier.weight(1f), onClick = { actions.navigate("life?tab=4") }) {
                        SectionLabel("Battery")
                        Text("${d.battery.percent}%", style = MaterialTheme.typography.headlineMedium, color = Nf.White)
                        Text(if (d.battery.charging) "Charging" else "${d.battery.temperatureC.toInt()}°C · ${d.battery.health}", style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                        Spacer(Modifier.height(10.dp)); Meter(d.battery.percent / 100f, warn = d.battery.percent <= 20 && !d.battery.charging)
                    }
                    NfCard(Modifier.weight(1f), onClick = { actions.navigate("life?tab=4") }) {
                        SectionLabel("Storage")
                        Text("${(100 - d.storage.usedFraction * 100).toInt()}% free", style = MaterialTheme.typography.headlineMedium, color = Nf.White)
                        Text("${d.storage.freeBytes.asGb()} of ${d.storage.totalBytes.asGb()}", style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                        Spacer(Modifier.height(10.dp)); Meter(d.storage.usedFraction, warn = d.storage.usedFraction > 0.9f)
                    }
                }
            }
        }
        // Quick apps
        if (s.quickApps.isNotEmpty()) item {
            NfCard(Modifier.fillMaxWidth()) {
                SectionLabel("Quick apps") { TextButton({ actions.navigate("settings") }) { Text("Edit", color = Nf.Silver) } }
                Spacer(Modifier.height(8.dp))
                s.quickApps.chunked(4).forEach { row ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                        row.forEach { app ->
                            Column(Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).clickable { vm.launch(app.packageName) }.padding(4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                app.icon?.let { Image(it, app.label, Modifier.size(44.dp)) }
                                Spacer(Modifier.height(4.dp))
                                Text(app.label, style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                        repeat(4 - row.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
        }
        // AI access
        item {
            NfCard(Modifier.fillMaxWidth(), onClick = { actions.navigate("ai") }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconBubble(Icons.Outlined.AutoAwesome, size = 40.dp)
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text("AI Center", style = MaterialTheme.typography.titleMedium, color = Nf.White)
                        Text(if (s.hasClaudeKey) "Claude ready · ChatGPT · Gemini" else "Add your Claude API key to chat here", style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                    }
                    Icon(Icons.Outlined.ChevronRight, null, tint = Nf.TextMuted)
                }
            }
        }
        item { Spacer(Modifier.height(12.dp)) }
    }
}

@Composable
private fun AskBar(value: String, onChange: (String) -> Unit, onSubmit: () -> Unit, onVoice: () -> Unit) {
    val shape = RoundedCornerShape(50)
    Row(
        Modifier.fillMaxWidth().clip(shape).background(Nf.Card).border(0.6.dp, Nf.Hairline, shape).padding(start = 18.dp, end = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Outlined.Search, null, tint = Nf.TextMuted, modifier = Modifier.size(18.dp))
        TextField(
            value, onChange, Modifier.weight(1f),
            placeholder = { Text("Ask, search, or “remind me at 5pm to…”", color = Nf.TextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
            keyboardActions = KeyboardActions(onGo = { onSubmit() }),
            colors = TextFieldDefaults.colors(
                focusedContainerColor = Nf.Card, unfocusedContainerColor = Nf.Card,
                focusedIndicatorColor = Nf.Card, unfocusedIndicatorColor = Nf.Card, cursorColor = Nf.Platinum,
            ),
        )
        IconButton(onVoice) {
            Box(Modifier.size(38.dp).clip(CircleShape).background(Nf.Platinum), contentAlignment = Alignment.Center) {
                Icon(Icons.Outlined.Mic, "Voice", tint = Nf.Black, modifier = Modifier.size(20.dp))
            }
        }
    }
}

@Composable
private fun OnboardingCard(onSave: (String) -> Unit) {
    var name by remember { mutableStateOf("") }
    NfCard(Modifier.fillMaxWidth()) {
        SectionLabel("Welcome to NIGHTFALL")
        Spacer(Modifier.height(8.dp))
        Text("What should I call you?", style = MaterialTheme.typography.titleMedium, color = Nf.White)
        Text("Everything you add stays encrypted on this phone. Nothing is sent anywhere unless you ask Claude something.",
            style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
        Spacer(Modifier.height(10.dp))
        OutlinedTextField(name, { name = it }, singleLine = true, label = { Text("Your name") }, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors())
        Spacer(Modifier.height(10.dp))
        SilverButton("Continue", { onSave(name) }, enabled = name.isNotBlank())
    }
}
