package me.ibrahybrid.nightfall.core.ai

import com.anthropic.client.AnthropicClient
import com.anthropic.client.okhttp.AnthropicOkHttpClient
import com.anthropic.core.JsonValue
import com.anthropic.errors.AnthropicServiceException
import com.anthropic.errors.AnthropicIoException
import com.anthropic.errors.RateLimitException
import com.anthropic.errors.UnauthorizedException
import com.anthropic.models.beta.messages.BetaOutputConfig
import com.anthropic.models.beta.messages.MessageCreateParams
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOn
import me.ibrahybrid.nightfall.core.data.ClaudeModel
import me.ibrahybrid.nightfall.core.data.Effort
import me.ibrahybrid.nightfall.core.security.Vault

data class Turn(val fromUser: Boolean, val text: String)

sealed interface StreamEvent {
    data class Text(val delta: String) : StreamEvent
    data class Done(val refused: Boolean) : StreamEvent
}

class NoApiKeyException : IllegalStateException("No Claude API key set. Add one in Settings › Claude.")

/**
 * Talks to the Claude Messages API with the official Anthropic SDK.
 * - The API key is read from the Keystore-backed [Vault] and never logged.
 * - History is replayed as plain text turns (no thinking blocks are stored or replayed).
 * - Server-side refusal fallback ("default") is enabled on Opus/Sonnet 5.5.
 */
class ClaudeService(private val vault: Vault) {
    @Volatile private var client: AnthropicClient? = null
    @Volatile private var clientKey: String? = null

    fun hasKey(): Boolean = vault.has(Vault.ANTHROPIC_KEY)

    @Synchronized
    fun setKey(key: String?) {
        vault.put(Vault.ANTHROPIC_KEY, key?.trim()?.takeIf { it.isNotEmpty() })
        client?.close(); client = null; clientKey = null
    }

    /** Last 4 characters only, for display. */
    fun keyHint(): String? = vault.get(Vault.ANTHROPIC_KEY)?.takeLast(4)

    @Synchronized
    private fun client(): AnthropicClient {
        val key = vault.get(Vault.ANTHROPIC_KEY) ?: throw NoApiKeyException()
        if (client == null || clientKey != key) {
            client?.close()
            client = AnthropicOkHttpClient.builder().apiKey(key).build()
            clientKey = key
        }
        return client!!
    }

    fun stream(system: String, turns: List<Turn>, model: ClaudeModel, effort: Effort, maxTokens: Long = 16_000): Flow<StreamEvent> = flow {
        val builder = MessageCreateParams.builder()
            .model(model.id)
            .maxTokens(maxTokens)
            .system(system)
            .outputConfig(BetaOutputConfig.builder().effort(BetaOutputConfig.Effort.of(effort.wire)).build())
        turns.forEach { if (it.fromUser) builder.addUserMessage(it.text) else builder.addAssistantMessage(it.text) }
        if (model.supportsFallback) {
            builder.addBeta("server-side-fallback-2026-07-01")
            builder.putAdditionalBodyProperty("fallbacks", JsonValue.from("default"))
        }
        val params = builder.build()

        var refused = false
        client().beta().messages().createStreaming(params).use { response ->
            val it = response.stream().iterator()
            while (it.hasNext()) {
                val event = it.next()
                event.contentBlockDelta().ifPresent { } // keep type narrowing explicit below
                val delta = event.contentBlockDelta().flatMap { d -> d.delta().text() }
                if (delta.isPresent) emit(StreamEvent.Text(delta.get().text()))
                event.messageDelta().ifPresent { md ->
                    md.delta().stopReason().ifPresent { r -> if (r.toString().equals("refusal", true)) refused = true }
                }
            }
        }
        emit(StreamEvent.Done(refused))
    }.flowOn(Dispatchers.IO)

    /** One-shot helper (used for briefings). */
    suspend fun complete(system: String, prompt: String, model: ClaudeModel, effort: Effort): String {
        val sb = StringBuilder()
        stream(system, listOf(Turn(true, prompt)), model, effort, maxTokens = 4000).collect { e -> if (e is StreamEvent.Text) sb.append(e.delta) }
        return sb.toString()
    }

    companion object {
        fun friendlyError(t: Throwable): String = when (t) {
            is NoApiKeyException -> t.message!!
            is UnauthorizedException -> "Claude rejected the API key. Check it in Settings › Claude."
            is RateLimitException -> "Rate limited by the Claude API. Wait a moment and try again."
            is AnthropicIoException -> "Network problem reaching Claude. Check your connection."
            is AnthropicServiceException -> "Claude API error (${t.statusCode()}): ${t.message ?: ""}".trim()
            else -> t.message ?: t.javaClass.simpleName
        }
    }
}
