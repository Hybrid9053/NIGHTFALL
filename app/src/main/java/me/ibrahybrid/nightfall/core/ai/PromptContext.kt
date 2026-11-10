package me.ibrahybrid.nightfall.core.ai

import me.ibrahybrid.nightfall.core.data.MemoryEntity
import me.ibrahybrid.nightfall.core.data.Settings
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** What will be sent with a request. Shown to the user in the chat header. */
data class SharedContext(val memories: List<MemoryEntity>) {
    val summary: String get() = if (memories.isEmpty()) "No personal context shared" else "Sharing ${memories.size} saved memor${if (memories.size == 1) "y" else "ies"}"
}

object PromptContext {
    fun system(settings: Settings, shared: SharedContext): String = buildString {
        append("You are NIGHTFALL, a calm, capable personal assistant running on ")
        append(if (settings.userName.isNotBlank()) "${settings.userName}'s" else "the user's")
        append(" Samsung Galaxy phone. Be concise and practical: short paragraphs, plain lists when they help, no filler. ")
        append("The phone app can store notes, tasks, reminders and memories locally, but you cannot act on the phone yourself; ")
        append("when an action would help, tell the user exactly what to tap or say (e.g. \"remind me at 17:00 to …\").\n")
        append("Current local time: ").append(SimpleDateFormat("EEEE d MMMM yyyy, HH:mm", Locale.getDefault()).format(Date())).append('\n')
        if (shared.memories.isNotEmpty()) {
            append("\nThe user chose to share these saved memories with you. Use them when relevant; don't recite them back unprompted:\n")
            shared.memories.forEach { append("- [").append(it.category.label).append("] ").append(it.title).append(": ").append(it.content.take(600)).append('\n') }
        }
    }
}
