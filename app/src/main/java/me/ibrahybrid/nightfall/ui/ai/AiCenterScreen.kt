package me.ibrahybrid.nightfall.ui.ai

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.AppContainer
import me.ibrahybrid.nightfall.R
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.data.ConversationEntity
import me.ibrahybrid.nightfall.core.data.PromptEntity
import me.ibrahybrid.nightfall.ui.ConfirmDialog
import me.ibrahybrid.nightfall.ui.NfActions
import me.ibrahybrid.nightfall.ui.components.*
import me.ibrahybrid.nightfall.ui.theme.Nf
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class ExternalAssistant(val name: String, val pkg: String, val web: String, val note: String)

val externalAssistants = listOf(
    ExternalAssistant("Claude app", "com.anthropic.claude", "https://claude.ai", "Official Anthropic app · your claude.ai account"),
    ExternalAssistant("ChatGPT", "com.openai.chatgpt", "https://chatgpt.com", "Official OpenAI app"),
    ExternalAssistant("Gemini", "com.google.android.apps.bard", "https://gemini.google.com", "Official Google app"),
)

class AiCenterViewModel(private val c: AppContainer) : ViewModel() {
    val conversations = c.db.chat().observeConversations().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val prompts = c.db.prompts().observeAll().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val shareCount = c.db.memories().observeShareableCount().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)
    val settings = c.settings.flow.stateIn(viewModelScope, SharingStarted.Eagerly, null)
    val hasKey = MutableStateFlow(c.claude.hasKey())
    fun refresh() { hasKey.value = c.claude.hasKey() }
    fun installed(pkg: String) = c.apps.isInstalled(pkg)
    fun launch(pkg: String) = c.apps.launch(pkg)
    fun deleteConversation(conv: ConversationEntity) = viewModelScope.launch { c.db.chat().deleteMessages(conv.id); c.db.chat().deleteConversationRow(conv.id) }
    fun addPrompt(title: String, body: String) = viewModelScope.launch { c.db.prompts().insert(PromptEntity(title = title, body = body)) }
    fun deletePrompt(p: PromptEntity) = viewModelScope.launch { c.db.prompts().delete(p) }
}

@Composable
fun AiCenterScreen(actions: NfActions) {
    val context = LocalContext.current
    val c = context.container
    val vm: AiCenterViewModel = viewModel { AiCenterViewModel(c) }
    val conversations by vm.conversations.collectAsState()
    val prompts by vm.prompts.collectAsState()
    val hasKey by vm.hasKey.collectAsState()
    val settings by vm.settings.collectAsState()
    val shareCount by vm.shareCount.collectAsState()
    var addPrompt by remember { mutableStateOf(false) }
    var deleteConv by remember { mutableStateOf<ConversationEntity?>(null) }
    LifecycleResumeEffect(Unit) { vm.refresh(); onPauseOrDispose { } }

    LazyColumn(
        Modifier.fillMaxSize().background(Nf.Black).statusBarsPadding(),
        contentPadding = PaddingValues(Nf.pad), verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Text("AI Center", style = MaterialTheme.typography.headlineLarge, color = Nf.White)
            Text("Your assistants, one place.", style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft)
        }
        item {
            NfCard(Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Image(painterResource(R.drawable.nf_logo), null, Modifier.size(40.dp))
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text("NIGHTFALL × Claude", style = MaterialTheme.typography.titleLarge, color = Nf.White)
                        Text(if (hasKey) "${settings?.model?.label} · ready" else "Needs your Anthropic API key", style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft)
                    }
                }
                Spacer(Modifier.height(12.dp))
                Text(
                    if ((settings?.shareMemoryWithAi == true) && shareCount > 0) "Claude can see $shareCount memories you marked shareable."
                    else "Claude sees only what you type. No memories are shared.",
                    style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted,
                )
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (hasKey) SilverButton("New chat", { actions.openChat(-1) }, icon = Icons.Outlined.Add)
                    else SilverButton("Add API key", { actions.navigate("settings") }, icon = Icons.Outlined.Key)
                    GhostButton("Voice", actions.voice, icon = Icons.Outlined.Mic)
                }
            }
        }
        item { SectionLabel("Official apps") }
        item {
            NfCard(Modifier.fillMaxWidth(), padding = 8.dp) {
                externalAssistants.forEach { a ->
                    val installed = vm.installed(a.pkg)
                    NfListRow(a.name, if (installed) a.note else "Not installed · opens ${a.web.removePrefix("https://")}",
                        leading = { IconBubble(if (a.pkg.contains("anthropic")) Icons.Outlined.AutoAwesome else Icons.Outlined.Forum, size = 36.dp) },
                        trailing = { Icon(Icons.Outlined.OpenInNew, null, tint = Nf.TextMuted, modifier = Modifier.size(18.dp)) },
                        onClick = {
                            if (!(installed && vm.launch(a.pkg))) context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(a.web)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                        })
                }
            }
        }
        item { SectionLabel("Saved prompts") { TextButton({ addPrompt = true }) { Text("+ New", color = Nf.Silver) } } }
        item {
            NfCard(Modifier.fillMaxWidth(), padding = 8.dp) {
                prompts.forEach { p ->
                    NfListRow(p.title, p.body.trim().take(70),
                        trailing = { if (!p.builtIn) IconButton({ vm.deletePrompt(p) }) { Icon(Icons.Outlined.Close, "Delete", tint = Nf.TextMuted) } },
                        onClick = { actions.ask(p.body) })
                }
            }
        }
        item { SectionLabel("Conversation history") }
        if (conversations.isEmpty()) item { EmptyHint("No conversations yet. They're stored encrypted on this phone.") }
        items(conversations, key = { it.id }) { conv ->
            NfCard(Modifier.fillMaxWidth(), padding = 8.dp, onClick = { actions.openChat(conv.id) }) {
                NfListRow(conv.title, SimpleDateFormat("d MMM · HH:mm", Locale.getDefault()).format(Date(conv.updatedAt)),
                    trailing = { IconButton({ deleteConv = conv }) { Icon(Icons.Outlined.DeleteOutline, "Delete", tint = Nf.TextMuted) } })
            }
        }
        item { Spacer(Modifier.height(16.dp)) }
    }

    if (addPrompt) {
        var title by remember { mutableStateOf("") }
        var body by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { addPrompt = false }, containerColor = Nf.Card, title = { Text("New saved prompt") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(title, { title = it }, label = { Text("Name") }, singleLine = true, colors = nfTextFieldColors())
                    OutlinedTextField(body, { body = it }, label = { Text("Prompt") }, minLines = 3, colors = nfTextFieldColors())
                }
            },
            confirmButton = { TextButton({ vm.addPrompt(title.ifBlank { body.take(24) }, body); addPrompt = false }, enabled = body.isNotBlank()) { Text("Save", color = Nf.Platinum) } },
            dismissButton = { TextButton({ addPrompt = false }) { Text("Cancel", color = Nf.TextSoft) } },
        )
    }
    deleteConv?.let { conv ->
        ConfirmDialog("Delete conversation?", "“${conv.title}” will be removed from this phone.", "Delete", { deleteConv = null }, destructive = true) {
            vm.deleteConversation(conv); deleteConv = null
        }
    }
}
