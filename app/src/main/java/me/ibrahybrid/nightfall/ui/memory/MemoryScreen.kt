package me.ibrahybrid.nightfall.ui.memory

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.AppContainer
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.data.MemoryCategory
import me.ibrahybrid.nightfall.core.data.MemoryEntity
import me.ibrahybrid.nightfall.ui.CaptureKind
import me.ibrahybrid.nightfall.ui.ConfirmDialog
import me.ibrahybrid.nightfall.ui.NfActions
import me.ibrahybrid.nightfall.ui.components.*
import me.ibrahybrid.nightfall.ui.theme.Nf

class MemoryViewModel(private val c: AppContainer) : ViewModel() {
    val all = c.db.memories().observeAll().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val settings = c.settings.flow.stateIn(viewModelScope, SharingStarted.Eagerly, null)
    fun update(m: MemoryEntity) = viewModelScope.launch { c.db.memories().update(m.copy(updatedAt = System.currentTimeMillis())) }
    fun delete(m: MemoryEntity) = viewModelScope.launch { c.db.memories().delete(m) }
    fun deleteAll() = viewModelScope.launch { c.db.memories().deleteAll() }
}

@Composable
fun MemoryScreen(actions: NfActions) {
    val c = LocalContext.current.container
    val vm: MemoryViewModel = viewModel { MemoryViewModel(c) }
    val all by vm.all.collectAsState()
    val settings by vm.settings.collectAsState()
    var filter by remember { mutableStateOf<MemoryCategory?>(null) }
    var editing by remember { mutableStateOf<MemoryEntity?>(null) }
    var confirmAll by remember { mutableStateOf(false) }
    val shown = all.filter { filter == null || it.category == filter }

    LazyColumn(Modifier.fillMaxSize().background(Nf.Black).statusBarsPadding(), contentPadding = PaddingValues(Nf.pad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Memory", style = MaterialTheme.typography.headlineLarge, color = Nf.White)
                    Text("Only what you choose to save.", style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft)
                }
                SilverButton("Add", { actions.capture(CaptureKind.MEMORY, "") }, icon = Icons.Outlined.Add)
            }
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Lock, null, tint = Nf.Silver, modifier = Modifier.size(18.dp)); Spacer(Modifier.width(10.dp))
                    Text("Encrypted on this phone (SQLCipher + Android Keystore). Never backed up to the cloud.", style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                }
                Spacer(Modifier.height(8.dp))
                Text(
                    if (settings?.shareMemoryWithAi == true) "Sharing with Claude is ON: items marked ◆ are included when you chat."
                    else "Sharing with Claude is OFF. Nothing here is sent anywhere.",
                    style = MaterialTheme.typography.bodySmall, color = Nf.Platinum,
                )
            }
        }
        item {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NfChip("All · ${all.size}", filter == null, { filter = null })
                MemoryCategory.entries.forEach { cat -> val n = all.count { it.category == cat }; if (n > 0) NfChip("${cat.label} · $n", filter == cat, { filter = cat }) }
            }
        }
        if (shown.isEmpty()) item { EmptyHint("Save preferences, goals, project details or instructions you want NIGHTFALL to keep. Try saying “remember that I prefer meetings after 10am”.") }
        items(shown, key = { it.id }) { m ->
            NfCard(Modifier.fillMaxWidth(), onClick = { editing = m }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(m.category.label.uppercase(), style = MaterialTheme.typography.labelSmall, color = Nf.TextMuted, modifier = Modifier.weight(1f))
                    if (m.shareWithAi) Text("◆ Claude", style = MaterialTheme.typography.labelSmall, color = Nf.Silver)
                }
                Spacer(Modifier.height(4.dp))
                Text(m.title, style = MaterialTheme.typography.titleMedium, color = Nf.White)
                if (m.content != m.title) Text(m.content, style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft, maxLines = 5)
            }
        }
        if (all.isNotEmpty()) item {
            TextButton({ confirmAll = true }) { Text("Delete all memories", color = Nf.Alert) }
        }
    }

    editing?.let { m ->
        var title by remember(m.id) { mutableStateOf(m.title) }
        var content by remember(m.id) { mutableStateOf(m.content) }
        var share by remember(m.id) { mutableStateOf(m.shareWithAi) }
        var cat by remember(m.id) { mutableStateOf(m.category) }
        var del by remember(m.id) { mutableStateOf(false) }
        AlertDialog(
            onDismissRequest = { editing = null }, containerColor = Nf.Card,
            title = { Text("Memory") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        MemoryCategory.entries.forEach { NfChip(it.label, cat == it, { cat = it }) }
                    }
                    OutlinedTextField(title, { title = it }, singleLine = true, label = { Text("Title") }, colors = nfTextFieldColors())
                    OutlinedTextField(content, { content = it }, minLines = 4, label = { Text("Content") }, colors = nfTextFieldColors())
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(share, { share = it }, colors = nfSwitchColors()); Spacer(Modifier.width(10.dp))
                        Text("Claude may use this", color = Nf.Platinum)
                    }
                }
            },
            confirmButton = { TextButton({ vm.update(m.copy(title = title, content = content, shareWithAi = share, category = cat)); editing = null }) { Text("Save", color = Nf.Platinum) } },
            dismissButton = { TextButton({ del = true }) { Text("Delete", color = Nf.Alert) } },
        )
        if (del) ConfirmDialog("Delete this memory?", "It will be permanently removed from this phone.", "Delete", { del = false }, destructive = true) { vm.delete(m); del = false; editing = null }
    }
    if (confirmAll) ConfirmDialog("Delete ALL memories?", "Every saved memory will be permanently erased from this phone. This can't be undone.", "Delete all", { confirmAll = false }, destructive = true) {
        vm.deleteAll(); confirmAll = false
    }
}
