package me.ibrahybrid.nightfall.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import me.ibrahybrid.nightfall.core.data.MemoryCategory
import me.ibrahybrid.nightfall.core.data.Repeat
import me.ibrahybrid.nightfall.ui.components.*
import me.ibrahybrid.nightfall.ui.theme.Nf
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

enum class CaptureKind(val label: String) { TASK("Task"), NOTE("Note"), MEMORY("Memory"), REMINDER("Reminder") }

data class CaptureResult(
    val kind: CaptureKind, val title: String, val body: String,
    val important: Boolean = false, val category: MemoryCategory = MemoryCategory.NOTE, val share: Boolean = false,
    val at: Long = 0, val repeat: Repeat = Repeat.NONE,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QuickCaptureSheet(initial: CaptureKind, initialText: String = "", onDismiss: () -> Unit, onSave: (CaptureResult) -> Unit) {
    var kind by remember { mutableStateOf(initial) }
    var title by remember { mutableStateOf(if (initial == CaptureKind.NOTE) "" else initialText) }
    var body by remember { mutableStateOf(if (initial == CaptureKind.NOTE) initialText else "") }
    var important by remember { mutableStateOf(false) }
    var category by remember { mutableStateOf(MemoryCategory.NOTE) }
    var share by remember { mutableStateOf(false) }
    var repeat by remember { mutableStateOf(Repeat.NONE) }
    var at by remember { mutableLongStateOf(Calendar.getInstance().apply { add(Calendar.HOUR_OF_DAY, 1); set(Calendar.MINUTE, 0) }.timeInMillis) }
    var pickTime by remember { mutableStateOf(false) }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = Nf.Card, dragHandle = { BottomSheetDefaults.DragHandle(color = Nf.Hairline) }) {
        Column(Modifier.padding(horizontal = 20.dp).padding(bottom = 28.dp).imePadding(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                CaptureKind.entries.forEach { NfChip(it.label, kind == it, { kind = it }) }
            }
            when (kind) {
                CaptureKind.NOTE -> {
                    OutlinedTextField(title, { title = it }, label = { Text("Title (optional)") }, singleLine = true, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors())
                    OutlinedTextField(body, { body = it }, label = { Text("Note") }, minLines = 4, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors())
                }
                CaptureKind.TASK -> {
                    OutlinedTextField(title, { title = it }, label = { Text("What needs doing?") }, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors())
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(important, { important = it }, colors = nfSwitchColors()); Spacer(Modifier.width(10.dp))
                        Text("Important", color = Nf.Platinum)
                    }
                }
                CaptureKind.MEMORY -> {
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        MemoryCategory.entries.forEach { NfChip(it.label, category == it, { category = it }) }
                    }
                    OutlinedTextField(title, { title = it }, label = { Text("Title") }, singleLine = true, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors())
                    OutlinedTextField(body, { body = it }, label = { Text("What should NIGHTFALL remember?") }, minLines = 3, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors())
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(share, { share = it }, colors = nfSwitchColors()); Spacer(Modifier.width(10.dp))
                        Column {
                            Text("Claude may use this", color = Nf.Platinum)
                            Text("Only sent if memory sharing is also on in Settings", style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted)
                        }
                    }
                }
                CaptureKind.REMINDER -> {
                    OutlinedTextField(title, { title = it }, label = { Text("Remind me to…") }, modifier = Modifier.fillMaxWidth(), colors = nfTextFieldColors())
                    GhostButton(SimpleDateFormat("EEE d MMM · HH:mm", Locale.getDefault()).format(Date(at)), { pickTime = true }, icon = Icons.Outlined.Schedule)
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Repeat.entries.forEach { NfChip(it.label, repeat == it, { repeat = it }) }
                    }
                }
            }
            val valid = when (kind) { CaptureKind.NOTE, CaptureKind.MEMORY -> body.isNotBlank(); else -> title.isNotBlank() }
            SilverButton("Save", { onSave(CaptureResult(kind, title, body, important, category, share, at, repeat)) }, Modifier.fillMaxWidth(), enabled = valid)
        }
    }
    if (pickTime) DateTimePickerDialog(at, onDismiss = { pickTime = false }) { at = it; pickTime = false }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateTimePickerDialog(initial: Long, onDismiss: () -> Unit, onPicked: (Long) -> Unit) {
    val cal = remember { Calendar.getInstance().apply { timeInMillis = initial } }
    var step by remember { mutableIntStateOf(0) }
    val dateState = rememberDatePickerState(initialSelectedDateMillis = initial)
    val timeState = rememberTimePickerState(cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE), is24Hour = true)
    if (step == 0) {
        DatePickerDialog(onDismissRequest = onDismiss, confirmButton = { TextButton({ step = 1 }) { Text("Next", color = Nf.Platinum) } },
            dismissButton = { TextButton(onDismiss) { Text("Cancel", color = Nf.TextSoft) } },
            colors = DatePickerDefaults.colors(containerColor = Nf.Card)) {
            DatePicker(dateState, colors = DatePickerDefaults.colors(containerColor = Nf.Card, selectedDayContainerColor = Nf.Platinum, selectedDayContentColor = Nf.Black, todayDateBorderColor = Nf.Silver))
        }
    } else {
        AlertDialog(onDismissRequest = onDismiss, containerColor = Nf.Card,
            confirmButton = {
                TextButton({
                    val d = Calendar.getInstance().apply { timeInMillis = dateState.selectedDateMillis ?: initial }
                    val out = Calendar.getInstance().apply {
                        set(d.get(Calendar.YEAR), d.get(Calendar.MONTH), d.get(Calendar.DAY_OF_MONTH), timeState.hour, timeState.minute, 0)
                        set(Calendar.MILLISECOND, 0)
                    }
                    onPicked(out.timeInMillis)
                }) { Text("Set", color = Nf.Platinum) }
            },
            dismissButton = { TextButton(onDismiss) { Text("Cancel", color = Nf.TextSoft) } },
            text = { TimePicker(timeState, colors = TimePickerDefaults.colors(clockDialColor = Nf.CardHigh, selectorColor = Nf.Platinum, timeSelectorSelectedContainerColor = Nf.CardHigh, timeSelectorUnselectedContainerColor = Nf.Black)) })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ShareSheet(text: String, onDismiss: () -> Unit, onNote: () -> Unit, onMemory: () -> Unit, onTask: () -> Unit, onSummarize: () -> Unit) {
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = Nf.Card) {
        Column(Modifier.padding(horizontal = 20.dp).padding(bottom = 28.dp)) {
            SectionLabel("Shared with NIGHTFALL")
            Spacer(Modifier.height(8.dp))
            Text(text.take(400), style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft, maxLines = 6)
            Spacer(Modifier.height(16.dp))
            NfListRow("Save as note", leading = { IconBubble(Icons.Outlined.StickyNote2) }, onClick = onNote)
            NfListRow("Save to memory", "Private unless you mark it shareable", leading = { IconBubble(Icons.Outlined.Bookmark) }, onClick = onMemory)
            NfListRow("Add as task", leading = { IconBubble(Icons.Outlined.TaskAlt) }, onClick = onTask)
            NfListRow("Ask Claude to summarize", "Sends this text to Claude", leading = { IconBubble(Icons.Outlined.AutoAwesome) }, onClick = onSummarize)
        }
    }
}

@Composable
fun ConfirmDialog(title: String, body: String, confirm: String, onDismiss: () -> Unit, destructive: Boolean = false, onConfirm: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss, containerColor = Nf.Card,
        title = { Text(title) },
        text = { Text(body, color = Nf.TextSoft) },
        confirmButton = { TextButton(onConfirm) { Text(confirm, color = if (destructive) Nf.Alert else Nf.Platinum) } },
        dismissButton = { TextButton(onDismiss) { Text("Cancel", color = Nf.TextSoft) } },
    )
}
