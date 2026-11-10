package me.ibrahybrid.nightfall.ui.ai

import android.content.ClipData
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.ui.NfActions
import me.ibrahybrid.nightfall.ui.components.*
import me.ibrahybrid.nightfall.ui.theme.Nf

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun ChatScreen(conversationId: Long, prefill: String, actions: NfActions, speakReplies: Boolean, speak: (String) -> Unit, onBack: () -> Unit) {
    val c = LocalContext.current.container
    val vm: ChatViewModel = viewModel(key = "chat-$conversationId") { ChatViewModel(c, conversationId) }
    val messages by vm.messages.collectAsState()
    val streaming by vm.streaming.collectAsState()
    val busy by vm.busy.collectAsState()
    val shared by vm.shared.collectAsState()
    val settings by vm.settings.collectAsState()
    val prompts by vm.prompts.collectAsState()
    val hasKey by vm.hasKey.collectAsState()
    var input by remember { mutableStateOf(prefill) }
    val list = rememberLazyListState()
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    var menuFor by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(messages.size, streaming) { val n = messages.size + (if (streaming != null) 1 else 0); if (n > 0) list.animateScrollToItem(n - 1) }

    Column(Modifier.fillMaxSize().background(Nf.Black).statusBarsPadding().imePadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onBack) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back", tint = Nf.Platinum) }
            Column(Modifier.weight(1f)) {
                Text("Claude", style = MaterialTheme.typography.titleMedium, color = Nf.White)
                Text("${settings?.model?.label ?: ""} · ${shared.summary}", style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted)
            }
            Icon(Icons.Outlined.Lock, null, tint = Nf.TextMuted, modifier = Modifier.size(16.dp).padding(end = 2.dp))
            Spacer(Modifier.width(12.dp))
        }
        HorizontalDivider(color = Nf.Hairline, thickness = 0.6.dp)

        if (!hasKey) {
            NfCard(Modifier.fillMaxWidth().padding(Nf.pad)) {
                SectionLabel("Claude API key needed")
                Spacer(Modifier.height(6.dp))
                Text("To chat inside NIGHTFALL, add your Anthropic API key (console.anthropic.com). It's stored encrypted with the Android Keystore. Or open the official Claude app from the AI Center.",
                    style = MaterialTheme.typography.bodyMedium, color = Nf.TextSoft)
                Spacer(Modifier.height(10.dp))
                SilverButton("Add API key", { actions.navigate("settings") })
            }
        }

        LazyColumn(Modifier.weight(1f).fillMaxWidth(), state = list, contentPadding = PaddingValues(Nf.pad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (messages.isEmpty() && streaming == null) item {
                Column(Modifier.fillMaxWidth().padding(top = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    androidx.compose.foundation.Image(androidx.compose.ui.res.painterResource(me.ibrahybrid.nightfall.R.drawable.nf_logo), null, Modifier.size(56.dp))
                    Spacer(Modifier.height(14.dp))
                    Text("How can I help tonight?", style = MaterialTheme.typography.headlineSmall, color = Nf.Platinum)
                    Text("Your messages go to Anthropic only when you press send.", style = MaterialTheme.typography.bodySmall, color = Nf.TextMuted)
                }
            }
            items(messages, key = { it.id }) { m ->
                Bubble(m.text, fromUser = m.role == "user", error = m.isError, onLong = { if (m.role != "user") menuFor = m.text })
            }
            streaming?.let { s -> item { Bubble(s.ifEmpty { "…" }, fromUser = false, error = false, onLong = {}) } }
        }

        if (input.isEmpty() && messages.isEmpty()) {
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = Nf.pad, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                prompts.forEach { p -> NfChip(p.title, onClick = { input = p.body }) }
            }
        }

        val shape = RoundedCornerShape(26.dp)
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp).navigationBarsPadding()
                .clip(shape).background(Nf.Card).border(0.6.dp, Nf.Hairline, shape).padding(start = 8.dp, end = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(actions.voice) { Icon(Icons.Outlined.Mic, "Voice", tint = Nf.Silver) }
            TextField(
                input, { input = it }, Modifier.weight(1f), placeholder = { Text("Message Claude", color = Nf.TextMuted) }, maxLines = 6,
                colors = TextFieldDefaults.colors(focusedContainerColor = Nf.Card, unfocusedContainerColor = Nf.Card, focusedIndicatorColor = Nf.Card, unfocusedIndicatorColor = Nf.Card, cursorColor = Nf.Platinum),
            )
            if (busy) IconButton(vm::stop) { Icon(Icons.Outlined.StopCircle, "Stop", tint = Nf.Platinum) }
            else IconButton({ val t = input; input = ""; vm.send(t) { if (speakReplies) speak(it) } }, enabled = input.isNotBlank() && hasKey) {
                Box(Modifier.size(38.dp).clip(CircleShape).background(if (input.isNotBlank() && hasKey) Nf.Platinum else Nf.CardHigh), contentAlignment = Alignment.Center) {
                    Icon(Icons.AutoMirrored.Outlined.Send, "Send", tint = Nf.Black, modifier = Modifier.size(18.dp))
                }
            }
        }
    }

    menuFor?.let { text ->
        AlertDialog(
            onDismissRequest = { menuFor = null }, containerColor = Nf.Card,
            title = { Text("Reply") },
            text = {
                Column {
                    NfListRow("Copy", leading = { IconBubble(Icons.Outlined.ContentCopy, size = 32.dp) }, onClick = {
                        scope.launch { clipboard.setClipEntry(ClipEntry(ClipData.newPlainText("Claude", text))) }; menuFor = null
                    })
                    NfListRow("Save as note", leading = { IconBubble(Icons.Outlined.StickyNote2, size = 32.dp) }, onClick = { vm.saveAsNote(text); menuFor = null; actions.toast("Saved as note.") })
                    NfListRow("Save to memory", leading = { IconBubble(Icons.Outlined.Bookmark, size = 32.dp) }, onClick = { vm.saveAsMemory(text); menuFor = null; actions.toast("Saved to memory.") })
                    NfListRow("Read aloud", leading = { IconBubble(Icons.Outlined.VolumeUp, size = 32.dp) }, onClick = { speak(text); menuFor = null })
                }
            },
            confirmButton = { TextButton({ menuFor = null }) { Text("Close", color = Nf.TextSoft) } },
        )
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun Bubble(text: String, fromUser: Boolean, error: Boolean, onLong: () -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = if (fromUser) Arrangement.End else Arrangement.Start) {
        val shape = RoundedCornerShape(20.dp, 20.dp, if (fromUser) 6.dp else 20.dp, if (fromUser) 20.dp else 6.dp)
        Box(
            Modifier.widthIn(max = 320.dp).clip(shape)
                .background(if (fromUser) Nf.Platinum else Nf.Card)
                .border(0.6.dp, if (fromUser) Nf.Platinum else Nf.Hairline, shape)
                .combinedClickable(onClick = {}, onLongClick = onLong)
                .padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            Text(text, style = MaterialTheme.typography.bodyLarge, color = when { fromUser -> Nf.Black; error -> Nf.Alert; else -> Nf.Platinum })
        }
    }
}
