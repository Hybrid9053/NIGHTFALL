package me.ibrahybrid.nightfall.core.data

import android.content.Context
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "nightfall_settings")

/** Claude models offered in Settings. Opus 5.5 is the default; you choose if you want cheaper. */
enum class ClaudeModel(val id: String, val label: String, val price: String, val supportsFallback: Boolean) {
    OPUS("claude-opus-5-5", "Claude Opus 5.5", "\$4 in / \$20 out per 1M tokens", true),
    SONNET("claude-sonnet-5-5", "Claude Sonnet 5.5", "\$2 in / \$10 out per 1M tokens", true),
    HAIKU("claude-haiku-5-5", "Claude Haiku 5.5", "\$0.10 in / \$0.50 out per 1M tokens", false);

    companion object { fun of(id: String?) = entries.firstOrNull { it.id == id } ?: OPUS }
}

enum class Effort(val wire: String, val label: String) { LOW("low", "Fast"), MEDIUM("medium", "Balanced"), HIGH("high", "Thorough") }

data class Settings(
    val userName: String = "",
    val onboarded: Boolean = false,
    val city: String = "",
    val cityLabel: String = "",
    val lat: Double? = null,
    val lon: Double? = null,
    val model: ClaudeModel = ClaudeModel.OPUS,
    val effort: Effort = Effort.MEDIUM,
    /** Master switch: memories marked "shareable" are only sent when this is on. */
    val shareMemoryWithAi: Boolean = false,
    /** Include open tasks / today's events when YOU ask Claude for a briefing. */
    val shareAgendaWithAi: Boolean = false,
    val speakReplies: Boolean = false,
    val quickApps: List<String> = emptyList(),
    // Automations: all off by default.
    val autoMorning: Boolean = false,
    val morningMinutes: Int = 7 * 60,
    val autoEvening: Boolean = false,
    val eveningMinutes: Int = 21 * 60,
    val autoBatteryCare: Boolean = false,
    val autoStorageWatch: Boolean = false,
)

class SettingsRepository(private val context: Context) {
    private object K {
        val name = stringPreferencesKey("user_name")
        val onboarded = booleanPreferencesKey("onboarded")
        val city = stringPreferencesKey("city")
        val cityLabel = stringPreferencesKey("city_label")
        val lat = doublePreferencesKey("lat")
        val lon = doublePreferencesKey("lon")
        val model = stringPreferencesKey("model")
        val effort = stringPreferencesKey("effort")
        val shareMem = booleanPreferencesKey("share_memory")
        val shareAgenda = booleanPreferencesKey("share_agenda")
        val speak = booleanPreferencesKey("speak_replies")
        val quickApps = stringPreferencesKey("quick_apps")
        val autoMorning = booleanPreferencesKey("auto_morning")
        val morningMin = intPreferencesKey("morning_min")
        val autoEvening = booleanPreferencesKey("auto_evening")
        val eveningMin = intPreferencesKey("evening_min")
        val autoBattery = booleanPreferencesKey("auto_battery")
        val autoStorage = booleanPreferencesKey("auto_storage")
    }

    val flow: Flow<Settings> = context.dataStore.data.map { p ->
        Settings(
            userName = p[K.name] ?: "",
            onboarded = p[K.onboarded] ?: false,
            city = p[K.city] ?: "",
            cityLabel = p[K.cityLabel] ?: "",
            lat = p[K.lat], lon = p[K.lon],
            model = ClaudeModel.of(p[K.model]),
            effort = Effort.entries.firstOrNull { it.wire == p[K.effort] } ?: Effort.MEDIUM,
            shareMemoryWithAi = p[K.shareMem] ?: false,
            shareAgendaWithAi = p[K.shareAgenda] ?: false,
            speakReplies = p[K.speak] ?: false,
            quickApps = (p[K.quickApps] ?: "").split('|').filter { it.isNotBlank() },
            autoMorning = p[K.autoMorning] ?: false,
            morningMinutes = p[K.morningMin] ?: (7 * 60),
            autoEvening = p[K.autoEvening] ?: false,
            eveningMinutes = p[K.eveningMin] ?: (21 * 60),
            autoBatteryCare = p[K.autoBattery] ?: false,
            autoStorageWatch = p[K.autoStorage] ?: false,
        )
    }

    suspend fun current(): Settings = flow.first()

    private suspend fun edit(block: (MutablePreferences) -> Unit) { context.dataStore.edit { block(it) } }

    suspend fun setName(v: String) = edit { it[K.name] = v.trim(); it[K.onboarded] = true }
    suspend fun setCity(query: String, label: String, lat: Double?, lon: Double?) = edit {
        it[K.city] = query; it[K.cityLabel] = label
        if (lat != null && lon != null) { it[K.lat] = lat; it[K.lon] = lon } else { it.remove(K.lat); it.remove(K.lon) }
    }
    suspend fun setModel(m: ClaudeModel) = edit { it[K.model] = m.id }
    suspend fun setEffort(e: Effort) = edit { it[K.effort] = e.wire }
    suspend fun setShareMemory(v: Boolean) = edit { it[K.shareMem] = v }
    suspend fun setShareAgenda(v: Boolean) = edit { it[K.shareAgenda] = v }
    suspend fun setSpeakReplies(v: Boolean) = edit { it[K.speak] = v }
    suspend fun setQuickApps(pkgs: List<String>) = edit { it[K.quickApps] = pkgs.joinToString("|") }
    suspend fun setMorning(enabled: Boolean, minutes: Int) = edit { it[K.autoMorning] = enabled; it[K.morningMin] = minutes }
    suspend fun setEvening(enabled: Boolean, minutes: Int) = edit { it[K.autoEvening] = enabled; it[K.eveningMin] = minutes }
    suspend fun setBatteryCare(v: Boolean) = edit { it[K.autoBattery] = v }
    suspend fun setStorageWatch(v: Boolean) = edit { it[K.autoStorage] = v }
    suspend fun clear() = edit { it.clear() }
}
