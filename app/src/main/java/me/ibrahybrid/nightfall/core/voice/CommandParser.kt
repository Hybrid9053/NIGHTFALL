package me.ibrahybrid.nightfall.core.voice

import java.util.Calendar

/** Commands NIGHTFALL can handle on-device, without the network. */
sealed interface Command {
    data class AddNote(val text: String) : Command
    data class AddTask(val text: String, val important: Boolean) : Command
    data class Remember(val text: String) : Command
    data class Remind(val text: String, val atMillis: Long) : Command
    data class OpenApp(val name: String) : Command
    data object Battery : Command
    data object Storage : Command
    data object Briefing : Command
    data class Ask(val text: String) : Command
}

object CommandParser {
    private val remindRx = Regex("^(?:please\\s+)?remind me(?:\\s+to)?\\s+(.+)$", RegexOption.IGNORE_CASE)
    private val inRx = Regex("\\s+in\\s+(\\d+|an?|one|two|three|five|ten|fifteen|twenty|thirty)\\s*(min(?:ute)?s?|h(?:ou)?rs?|hours?)\\s*$", RegexOption.IGNORE_CASE)
    private val atRx = Regex("\\s+(?:(today|tomorrow)\\s+)?at\\s+(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?(?:\\s+(today|tomorrow))?\\s*$", RegexOption.IGNORE_CASE)
    private val tomorrowRx = Regex("\\s+tomorrow\\s*$", RegexOption.IGNORE_CASE)

    private val words = mapOf("a" to 1, "an" to 1, "one" to 1, "two" to 2, "three" to 3, "five" to 5, "ten" to 10, "fifteen" to 15, "twenty" to 20, "thirty" to 30)

    fun parse(input: String, now: Long = System.currentTimeMillis()): Command {
        val raw = input.trim().trimEnd('.', '!')
        val lower = raw.lowercase()

        remindRx.find(raw)?.let { m -> parseReminder(m.groupValues[1], now)?.let { return it } }

        prefix(raw, "take a note", "make a note", "new note", "note that", "note")?.let { return Command.AddNote(it) }
        prefix(raw, "add an important task", "important task")?.let { return Command.AddTask(it, important = true) }
        prefix(raw, "add a task", "add task", "new task", "task", "todo", "to do", "add to my list")?.let { return Command.AddTask(it, important = false) }
        prefix(raw, "remember that", "remember")?.let { return Command.Remember(it) }
        prefix(raw, "open", "launch", "start")?.let { if (it.split(' ').size <= 3) return Command.OpenApp(it) }

        if (lower in setOf("battery", "battery status", "how is my battery", "how's my battery", "battery level")) return Command.Battery
        if (lower in setOf("storage", "storage status", "how much storage", "how much space do i have", "free space")) return Command.Storage
        if (lower in setOf("briefing", "daily briefing", "my day", "what's my day", "what is my day", "good morning", "brief me")) return Command.Briefing
        return Command.Ask(raw)
    }

    private fun prefix(s: String, vararg ps: String): String? {
        for (p in ps) {
            if (s.length > p.length && s.substring(0, p.length).equals(p, true) && (s[p.length] == ' ' || s[p.length] == ':')) {
                val rest = s.substring(p.length).trimStart(' ', ':').trim()
                if (rest.isNotEmpty()) return rest.replaceFirstChar { it.uppercase() }
            }
        }
        return null
    }

    private fun parseReminder(body: String, now: Long): Command.Remind? {
        inRx.find(body)?.let { m ->
            val n = m.groupValues[1].toIntOrNull() ?: words[m.groupValues[1].lowercase()] ?: return null
            val unitMs = if (m.groupValues[2].lowercase().startsWith("h")) 3_600_000L else 60_000L
            return Command.Remind(clean(body.substring(0, m.range.first)), now + n * unitMs)
        }
        atRx.find(body)?.let { m ->
            var hour = m.groupValues[2].toInt()
            val minute = m.groupValues[3].toIntOrNull() ?: 0
            val ampm = m.groupValues[4].lowercase().replace(".", "")
            if (hour > 23 || minute > 59) return null
            if (ampm == "pm" && hour < 12) hour += 12
            if (ampm == "am" && hour == 12) hour = 0
            val day = (m.groupValues[1].ifEmpty { m.groupValues[5] }).lowercase()
            val cal = Calendar.getInstance().apply {
                timeInMillis = now; set(Calendar.HOUR_OF_DAY, hour); set(Calendar.MINUTE, minute); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
            }
            if (day == "tomorrow") cal.add(Calendar.DAY_OF_YEAR, 1)
            else if (cal.timeInMillis <= now) cal.add(Calendar.DAY_OF_YEAR, 1)
            return Command.Remind(clean(body.substring(0, m.range.first)), cal.timeInMillis)
        }
        tomorrowRx.find(body)?.let { m ->
            val cal = Calendar.getInstance().apply {
                timeInMillis = now; add(Calendar.DAY_OF_YEAR, 1); set(Calendar.HOUR_OF_DAY, 9); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
            }
            return Command.Remind(clean(body.substring(0, m.range.first)), cal.timeInMillis)
        }
        return null
    }

    private fun clean(s: String) = s.trim().trimEnd(',', '.').replaceFirstChar { it.uppercase() }
}
