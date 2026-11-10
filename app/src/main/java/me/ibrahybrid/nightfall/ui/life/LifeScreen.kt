package me.ibrahybrid.nightfall.ui.life

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.AppContainer
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.calendar.CalEvent
import me.ibrahybrid.nightfall.core.data.*
import me.ibrahybrid.nightfall.core.device.DeviceSnapshot
import me.ibrahybrid.nightfall.core.device.Tip
import me.ibrahybrid.nightfall.core.device.asGb
import me.ibrahybrid.nightfall.ui.CaptureKind
import me.ibrahybrid.nightfall.ui.ConfirmDialog
import me.ibrahybrid.nightfall.ui.NfActions
import me.ibrahybrid.nightfall.ui.components.*
import me.ibrahybrid.nightfall.ui.theme.Nf
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

class LifeViewModel(private val c: AppContainer) : ViewModel() {
    private fun startOf(field: Int) = Calendar.getInstance().apply {
        if (field == Calendar.WEEK_OF_YEAR) set(Calendar.DAY_OF_WEEK, firstDayOfWeek)
        set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }.timeInMillis

    val tasks = c.db.tasks().observeAll().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val notes = c.db.notes().observeAll().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val reminders = c.db.reminders().observeAll().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val doneToday = c.db.tasks().observeCompletedSince(startOf(Calendar.DAY_OF_YEAR)).stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)
    val doneWeek = c.db.tasks().observeCompletedSince(startOf(Calendar.WEEK_OF_YEAR)).stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)
    val events = MutableStateFlow<List<CalEvent>>(emptyList())
    val device = MutableStateFlow<DeviceSnapshot?>(null)
    val tips = MutableStateFlow<List<Tip>>(emptyList())
    val exact = MutableStateFlow(true)

    fun refresh() {
        val snap = c.device.snapshot()
        device.value = snap; tips.value = c.device.tips(snap)
        events.value = c.calendar.upcoming(hours = 24 * 7, limit = 20)
        exact.value = c.reminders.canExact()
    }

    fun toggle(t: TaskEntity) = viewModelScope.launch { c.repo.toggleTask(t) }
    fun star(t: TaskEntity) = viewModelScope.launch { c.repo.updateTask(t.copy(important = !t.important)) }
    fun delete(t: TaskEntity) = viewModelScope.launch { c.repo.deleteTask(t) }
    fun clearDone() = viewModelScope.launch { c.repo.clearDoneTasks() }
    fun saveNote(n: NoteEntity) = viewModelScope.launch { c.db.notes().update(n.copy(updatedAt = System.currentTimeMillis())) }
    fun pin(n: NoteEntity) = viewModelScope.launch { c.db.notes().update(n.copy(pinned = !n.pinned)) }
    fun deleteNote(n: NoteEntity) = viewModelScope.launch { c.db.notes().delete(n) }
    fun toggleReminder(r: ReminderEntity) = viewModelScope.launch {
        val now = System.currentTimeMillis()
        val reactivated = if (!r.active && r.triggerAt < now) r.copy(active = true, triggerAt = me.ibrahybrid.nightfall.core.reminders.ReminderScheduler.nextOccurrence(r, now) ?: (now + 3600_000)) else r.copy(active = !r.active)
        c.repo.updateReminder(reactivated)
    }
    fun deleteReminder(r: ReminderEntity) = viewModelScope.launch { c.repo.deleteReminder(r) }
    fun addRoutine(text: String, minutes: Int, repeat: Repeat) = viewModelScope.launch {
        c.repo.addReminder(text, me.ibrahybrid.nightfall.core.reminders.ReminderScheduler.nextDaily(minutes, System.currentTimeMillis()), repeat)
    }
}

private val tabsLabels = listOf("Overview", "Tasks", "Notes", "Reminders", "Device")

@Composable
fun LifeScreen(actions: NfActions, initialTab: Int) {
    val c = LocalContext.current.container
    val vm: LifeViewModel = viewModel { LifeViewModel(c) }
    var tab by rememberSaveable(initialTab) { mutableIntStateOf(initialTab) }
    LifecycleResumeEffect(Unit) { vm.refresh(); onPauseOrDispose { } }

    Column(Modifier.fillMaxSize().background(Nf.Black).statusBarsPadding()) {
        Column(Modifier.padding(horizontal = Nf.pad, vertical = 8.dp)) {
            Text("Life", style = MaterialTheme.typography.headlineLarge, color = Nf.White)
            Text("Plans, notes and your phone's health.", style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft)
        }
        SecondaryScrollableTabRow(
            selectedTabIndex = tab, containerColor = Nf.Black, contentColor = Nf.Platinum, edgePadding = Nf.pad,
            indicator = { TabRowDefaults.SecondaryIndicator(Modifier.tabIndicatorOffset(tab), color = Nf.Platinum, height = 1.5.dp) },
            divider = { HorizontalDivider(color = Nf.Hairline, thickness = 0.6.dp) },
        ) {
            tabsLabels.forEachIndexed { i, l ->
                Tab(tab == i, { tab = i }, text = { Text(l, style = MaterialTheme.typography.labelLarge, color = if (tab == i) Nf.Platinum else Nf.TextMuted) })
            }
        }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(Nf.pad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            when (tab) {
                0 -> overview(vm, actions) { tab = it }
                1 -> tasksTab(vm, actions)
                2 -> notesTab(vm, actions)
                3 -> remindersTab(vm, actions)
                4 -> deviceTab(vm)
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}

private fun LazyListScope.overview(vm: LifeViewModel, actions: NfActions, goTab: (Int) -> Unit) {
    item {
        val tasks by vm.tasks.collectAsState()
        val today by vm.doneToday.collectAsState()
        val week by vm.doneWeek.collectAsState()
        val open = tasks.count { !it.done }
        NfCard(Modifier.fillMaxWidth()) {
            SectionLabel("Productivity")
            Spacer(Modifier.height(10.dp))
            Row {
                Stat("$today", "done today", Modifier.weight(1f))
                Stat("$week", "this week", Modifier.weight(1f))
                Stat("$open", "open", Modifier.weight(1f))
            }
            Spacer(Modifier.height(12.dp))
            val total = (today + open).coerceAtLeast(1)
            Meter(today.toFloat() / total)
            Spacer(Modifier.height(8.dp))
            Text(
                when {
                    open == 0 && today > 0 -> "Everything done. Well earned."
                    open > 8 -> "Long list. Mark three as important and focus on those first."
                    tasks.any { !it.done && it.important } -> "Start with your important tasks while energy is high."
                    else -> "Pick one task and finish it before switching."
                }, style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft,
            )
        }
    }
    item {
        val events by vm.events.collectAsState()
        NfCard(Modifier.fillMaxWidth()) {
            SectionLabel("This week")
            if (events.isEmpty()) EmptyHint("No events, or calendar not connected (Home › Connect calendar).")
            val f = SimpleDateFormat("EEE d · HH:mm", Locale.getDefault())
            events.take(6).forEach { e -> NfListRow(e.title, if (e.allDay) SimpleDateFormat("EEE d", Locale.getDefault()).format(Date(e.begin)) + " · all day" else f.format(Date(e.begin))) }
        }
    }
    item {
        val rem by vm.reminders.collectAsState()
        NfCard(Modifier.fillMaxWidth(), onClick = { goTab(3) }) {
            SectionLabel("Next reminders")
            val upcoming = rem.filter { it.active }.take(3)
            if (upcoming.isEmpty()) EmptyHint("None set. Try saying “remind me at 6pm to call home”.")
            val f = SimpleDateFormat("EEE HH:mm", Locale.getDefault())
            upcoming.forEach { NfListRow(it.text, f.format(Date(it.triggerAt)) + if (it.repeat != Repeat.NONE) " · ${it.repeat.label}" else "") }
        }
    }
    item {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GhostButton("Task", { actions.capture(CaptureKind.TASK, "") }, icon = Icons.Outlined.Add)
            GhostButton("Note", { actions.capture(CaptureKind.NOTE, "") }, icon = Icons.Outlined.Add)
            GhostButton("Reminder", { actions.capture(CaptureKind.REMINDER, "") }, icon = Icons.Outlined.Add)
        }
    }
}

@Composable
private fun Stat(value: String, label: String, modifier: Modifier) {
    Column(modifier) {
        Text(value, style = MaterialTheme.typography.displaySmall, color = Nf.White)
        Text(label, style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
    }
}

private fun LazyListScope.tasksTab(vm: LifeViewModel, actions: NfActions) {
    item {
        var quick by remember { mutableStateOf("") }
        OutlinedTextField(quick, { quick = it }, Modifier.fillMaxWidth(), placeholder = { Text("Add a task and press enter") }, singleLine = true,
            colors = nfTextFieldColors(),
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(imeAction = androidx.compose.ui.text.input.ImeAction.Done),
            keyboardActions = androidx.compose.foundation.text.KeyboardActions(onDone = { if (quick.isNotBlank()) { actions.runText("task $quick"); quick = "" } }),
            trailingIcon = { IconButton({ if (quick.isNotBlank()) { actions.runText("task $quick"); quick = "" } }) { Icon(Icons.Outlined.Add, "Add", tint = Nf.Platinum) } })
    }
    item {
        val tasks by vm.tasks.collectAsState()
        var confirmClear by remember { mutableStateOf(false) }
        val open = tasks.filter { !it.done }
        val done = tasks.filter { it.done }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            NfCard(Modifier.fillMaxWidth(), padding = 10.dp) {
                SectionLabel("Open · ${open.size}", Modifier.padding(start = 8.dp, top = 6.dp))
                if (open.isEmpty()) EmptyHint("Nothing open.", Modifier.padding(start = 8.dp))
                open.forEach { TaskRow(it, vm) }
            }
            if (done.isNotEmpty()) NfCard(Modifier.fillMaxWidth(), padding = 10.dp) {
                SectionLabel("Done · ${done.size}", Modifier.padding(start = 8.dp, top = 6.dp)) { TextButton({ confirmClear = true }) { Text("Clear", color = Nf.TextSoft) } }
                done.take(30).forEach { TaskRow(it, vm) }
            }
        }
        if (confirmClear) ConfirmDialog("Clear completed tasks?", "Completed tasks will be deleted from this phone.", "Clear", { confirmClear = false }, destructive = true) { vm.clearDone(); confirmClear = false }
    }
}

@Composable
private fun TaskRow(t: TaskEntity, vm: LifeViewModel) {
    NfListRow(
        t.title, listOfNotNull(if (t.important) "Important" else null, t.dueAt?.let { SimpleDateFormat("EEE d MMM", Locale.getDefault()).format(Date(it)) }).joinToString(" · ").ifBlank { null },
        titleColor = if (t.done) Nf.TextMuted else Nf.White,
        leading = {
            Box(Modifier.size(22.dp).clip(CircleShape).border(1.2.dp, if (t.done) Nf.TextMuted else Nf.Silver, CircleShape)
                .background(if (t.done) Nf.TextMuted else Nf.Card).clickable { vm.toggle(t) }, contentAlignment = Alignment.Center) {
                if (t.done) Icon(Icons.Outlined.Check, null, tint = Nf.Black, modifier = Modifier.size(14.dp))
            }
        },
        trailing = {
            Row {
                IconButton({ vm.star(t) }, Modifier.size(36.dp)) { Icon(if (t.important) Icons.Outlined.Star else Icons.Outlined.StarOutline, "Important", tint = if (t.important) Nf.Platinum else Nf.TextMuted, modifier = Modifier.size(18.dp)) }
                IconButton({ vm.delete(t) }, Modifier.size(36.dp)) { Icon(Icons.Outlined.Close, "Delete", tint = Nf.TextMuted, modifier = Modifier.size(18.dp)) }
            }
        },
    )
}

private fun LazyListScope.notesTab(vm: LifeViewModel, actions: NfActions) {
    item {
        SectionLabel("Notes") { TextButton({ actions.capture(CaptureKind.NOTE, "") }) { Text("+ New", color = Nf.Silver) } }
    }
    item {
        val notes by vm.notes.collectAsState()
        var editing by remember { mutableStateOf<NoteEntity?>(null) }
        var deleting by remember { mutableStateOf<NoteEntity?>(null) }
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            if (notes.isEmpty()) EmptyHint("No notes yet.")
            notes.forEach { n ->
                NfCard(Modifier.fillMaxWidth(), onClick = { editing = n }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(n.title, style = MaterialTheme.typography.titleMedium, color = Nf.White, modifier = Modifier.weight(1f))
                        if (n.pinned) Icon(Icons.Outlined.PushPin, null, tint = Nf.Silver, modifier = Modifier.size(16.dp))
                    }
                    if (n.body != n.title) Text(n.body, style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft, maxLines = 4)
                    Text(SimpleDateFormat("d MMM · HH:mm", Locale.getDefault()).format(Date(n.updatedAt)), style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted, modifier = Modifier.padding(top = 6.dp))
                }
            }
        }
        editing?.let { n ->
            var title by remember(n.id) { mutableStateOf(n.title) }
            var body by remember(n.id) { mutableStateOf(n.body) }
            AlertDialog(
                onDismissRequest = { editing = null }, containerColor = Nf.Card,
                title = { OutlinedTextField(title, { title = it }, singleLine = true, colors = nfTextFieldColors(), label = { Text("Title") }) },
                text = { OutlinedTextField(body, { body = it }, minLines = 6, colors = nfTextFieldColors(), modifier = Modifier.fillMaxWidth()) },
                confirmButton = { TextButton({ vm.saveNote(n.copy(title = title, body = body)); editing = null }) { Text("Save", color = Nf.Platinum) } },
                dismissButton = {
                    Row {
                        TextButton({ vm.pin(n); editing = null }) { Text(if (n.pinned) "Unpin" else "Pin", color = Nf.TextSoft) }
                        TextButton({ actions.ask("Summarize this note and suggest next steps:\n\n$body"); editing = null }) { Text("Ask Claude", color = Nf.TextSoft) }
                        TextButton({ deleting = n; editing = null }) { Text("Delete", color = Nf.Alert) }
                    }
                },
            )
        }
        deleting?.let { n -> ConfirmDialog("Delete note?", "“${n.title}” will be removed.", "Delete", { deleting = null }, destructive = true) { vm.deleteNote(n); deleting = null } }
    }
}

private fun LazyListScope.remindersTab(vm: LifeViewModel, actions: NfActions) {
    item {
        val exact by vm.exact.collectAsState()
        val context = LocalContext.current
        if (!exact) NfCard(Modifier.fillMaxWidth()) {
            SectionLabel("Timing")
            Text("Reminders may arrive a few minutes late. For exact times, allow “Alarms & reminders” for NIGHTFALL. You decide; nothing changes unless you tap Allow there.",
                style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
            Spacer(Modifier.height(8.dp))
            GhostButton("Open permission page", {
                context.startActivity(Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, android.net.Uri.parse("package:${context.packageName}")))
            })
        }
    }
    item { SectionLabel("Reminders") { TextButton({ actions.capture(CaptureKind.REMINDER, "") }) { Text("+ New", color = Nf.Silver) } } }
    item {
        val rem by vm.reminders.collectAsState()
        val f = SimpleDateFormat("EEE d MMM · HH:mm", Locale.getDefault())
        NfCard(Modifier.fillMaxWidth(), padding = 10.dp) {
            if (rem.isEmpty()) EmptyHint("No reminders.", Modifier.padding(8.dp))
            rem.forEach { r ->
                NfListRow(r.text, f.format(Date(r.triggerAt)) + (if (r.repeat != Repeat.NONE) " · ${r.repeat.label}" else "") + if (!r.active) " · off" else "",
                    titleColor = if (r.active) Nf.White else Nf.TextMuted,
                    trailing = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Switch(r.active, { vm.toggleReminder(r) }, colors = nfSwitchColors())
                            IconButton({ vm.deleteReminder(r) }) { Icon(Icons.Outlined.Close, "Delete", tint = Nf.TextMuted) }
                        }
                    })
            }
        }
    }
    item {
        NfCard(Modifier.fillMaxWidth()) {
            SectionLabel("Routine ideas (tap to add)")
            Spacer(Modifier.height(4.dp))
            listOf(
                Triple("Drink a glass of water", 10 * 60, Repeat.DAILY),
                Triple("Plan tomorrow's top 3 tasks", 20 * 60 + 30, Repeat.WEEKDAYS),
                Triple("Weekly review: tasks, notes, goals", 16 * 60, Repeat.WEEKLY),
                Triple("Stand up and stretch", 15 * 60, Repeat.WEEKDAYS),
            ).forEach { (t, m, r) ->
                NfListRow(t, "%02d:%02d · %s".format(m / 60, m % 60, r.label), leading = { IconBubble(Icons.Outlined.Repeat, size = 32.dp) }, onClick = { vm.addRoutine(t, m, r); actions.toast("Routine added.") })
            }
        }
    }
}

private fun LazyListScope.deviceTab(vm: LifeViewModel) {
    item {
        val d by vm.device.collectAsState()
        d?.let { s ->
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                NfCard(Modifier.fillMaxWidth()) {
                    SectionLabel("Battery")
                    Text("${s.battery.percent}%", style = MaterialTheme.typography.displaySmall, color = Nf.White)
                    Meter(s.battery.percent / 100f, warn = s.battery.percent <= 20 && !s.battery.charging)
                    Spacer(Modifier.height(10.dp))
                    KV("Status", if (s.battery.charging) "Charging" else "On battery")
                    KV("Temperature", "%.1f°C".format(s.battery.temperatureC) + if (s.battery.temperatureC >= 40) " · warm" else "")
                    KV("Health (Android)", s.battery.health)
                    s.battery.currentMa?.let { KV("Current", "$it mA") }
                }
                NfCard(Modifier.fillMaxWidth()) {
                    SectionLabel("Storage")
                    Text("${s.storage.freeBytes.asGb()} free", style = MaterialTheme.typography.displaySmall, color = Nf.White)
                    Meter(s.storage.usedFraction, warn = s.storage.usedFraction > 0.9f)
                    Spacer(Modifier.height(6.dp)); KV("Total", s.storage.totalBytes.asGb())
                }
                NfCard(Modifier.fillMaxWidth()) {
                    SectionLabel("Memory (RAM)")
                    Text("${s.memory.availBytes.asGb()} available", style = MaterialTheme.typography.displaySmall, color = Nf.White)
                    Meter(s.memory.usedFraction, warn = s.memory.low)
                    Spacer(Modifier.height(6.dp)); KV("Total", s.memory.totalBytes.asGb()); KV("Profiles running", "${s.profiles}")
                }
            }
        }
    }
    item {
        val tips by vm.tips.collectAsState()
        val context = LocalContext.current
        NfCard(Modifier.fillMaxWidth()) {
            SectionLabel("Suggestions")
            Text("NIGHTFALL never changes settings. Buttons only open the right system page for you.", style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted)
            tips.forEach { t ->
                Spacer(Modifier.height(12.dp))
                Text(t.title, style = MaterialTheme.typography.titleSmall, color = Nf.White)
                Text(t.detail, style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                if (t.settingsAction != null) TextButton({ runCatching { context.startActivity(Intent(t.settingsAction).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } }, contentPadding = PaddingValues(0.dp)) {
                    Text(t.actionLabel ?: "Open", color = Nf.Silver)
                }
            }
        }
    }
}

@Composable
private fun KV(k: String, v: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
        Text(k, style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft, modifier = Modifier.weight(1f))
        Text(v, style = MaterialTheme.typography.bodyMedium, color = Nf.Platinum)
    }
}
