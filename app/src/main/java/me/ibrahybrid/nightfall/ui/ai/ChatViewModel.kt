package me.ibrahybrid.nightfall.ui.ai

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.AppContainer
import me.ibrahybrid.nightfall.core.ai.*
import me.ibrahybrid.nightfall.core.data.MemoryCategory
import me.ibrahybrid.nightfall.core.data.MessageEntity
import me.ibrahybrid.nightfall.core.data.ConversationEntity

@OptIn(ExperimentalCoroutinesApi::class)
class ChatViewModel(private val c: AppContainer, startId: Long) : ViewModel() {
    private val conversationId = MutableStateFlow(startId)
    val messages: StateFlow<List<MessageEntity>> = conversationId
        .flatMapLatest { id -> if (id < 0) flowOf(emptyList()) else c.db.chat().observeMessages(id) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val streaming = MutableStateFlow<String?>(null)
    val busy = MutableStateFlow(false)
    val shared = MutableStateFlow(SharedContext(emptyList()))
    val settings = c.settings.flow.stateIn(viewModelScope, SharingStarted.Eagerly, null)
    val prompts = c.db.prompts().observeAll().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val hasKey = MutableStateFlow(c.claude.hasKey())
    private var job: Job? = null

    init { refreshShared() }

    fun refreshShared() = viewModelScope.launch {
        val s = c.settings.current()
        shared.value = SharedContext(if (s.shareMemoryWithAi) c.db.memories().shareable() else emptyList())
        hasKey.value = c.claude.hasKey()
    }

    fun send(text: String, onReply: (String) -> Unit) {
        if (text.isBlank() || busy.value) return
        job = viewModelScope.launch {
            busy.value = true
            val s = c.settings.current()
            var id = conversationId.value
            if (id < 0) {
                id = c.db.chat().insertConversation(ConversationEntity(title = text.lineSequence().first().take(60), model = s.model.id))
                conversationId.value = id
            }
            c.db.chat().insertMessage(MessageEntity(conversationId = id, role = "user", text = text.trim()))
            val history = c.db.chat().messages(id).filter { !it.isError }.map { Turn(it.role == "user", it.text) }
            refreshShared().join()
            val system = PromptContext.system(s, shared.value)
            val sb = StringBuilder()
            streaming.value = ""
            try {
                c.claude.stream(system, history, s.model, s.effort).collect { e ->
                    when (e) {
                        is StreamEvent.Text -> { sb.append(e.delta); streaming.value = sb.toString() }
                        is StreamEvent.Done -> if (e.refused && sb.isEmpty()) sb.append("Claude declined to answer this request.")
                    }
                }
                Log.i("NightfallClaude", "Claude reply ok (model=${s.model.id}, ${sb.length} chars)")
                val reply = sb.toString().ifBlank { "(No response)" }
                c.db.chat().insertMessage(MessageEntity(conversationId = id, role = "assistant", text = reply))
                c.db.chat().conversation(id)?.let { c.db.chat().updateConversation(it.copy(updatedAt = System.currentTimeMillis())) }
                onReply(reply)
            } catch (t: Throwable) {
                if (t is kotlinx.coroutines.CancellationException) {
                    if (sb.isNotEmpty()) c.db.chat().insertMessage(MessageEntity(conversationId = id, role = "assistant", text = sb.toString() + " …"))
                    throw t
                }
                // Log the failure type and API message for diagnosis. The API key is never part of SDK exception messages.
                Log.w("NightfallClaude", "Claude request failed (model=${s.model.id}): ${t.javaClass.name}: ${ClaudeService.friendlyError(t)}", t)
                c.db.chat().insertMessage(MessageEntity(conversationId = id, role = "assistant", text = ClaudeService.friendlyError(t), isError = true))
            } finally {
                streaming.value = null
                busy.value = false
            }
        }
    }

    fun stop() { job?.cancel() }

    fun saveAsNote(text: String) = viewModelScope.launch { c.repo.addNote("From Claude", text) }
    fun saveAsMemory(text: String) = viewModelScope.launch { c.repo.addMemory(MemoryCategory.FACT, "From Claude", text, false) }
}
