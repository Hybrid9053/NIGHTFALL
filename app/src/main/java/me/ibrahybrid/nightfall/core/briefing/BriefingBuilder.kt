package me.ibrahybrid.nightfall.core.briefing

import me.ibrahybrid.nightfall.core.calendar.CalEvent
import me.ibrahybrid.nightfall.core.data.ReminderEntity
import me.ibrahybrid.nightfall.core.data.TaskEntity
import me.ibrahybrid.nightfall.core.device.DeviceSnapshot
import me.ibrahybrid.nightfall.core.weather.Weather
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class BriefingInput(
    val name: String,
    val now: Long,
    val tasks: List<TaskEntity>,
    val events: List<CalEvent>,
    val reminders: List<ReminderEntity>,
    val weather: Weather?,
    val device: DeviceSnapshot?,
)

/** Builds the daily briefing entirely on-device. No network, no AI required. */
object BriefingBuilder {
    fun greeting(now: Long = System.currentTimeMillis()): String {
        val h = Calendar.getInstance().apply { timeInMillis = now }.get(Calendar.HOUR_OF_DAY)
        return when (h) { in 5..11 -> "Good morning"; in 12..16 -> "Good afternoon"; in 17..21 -> "Good evening"; else -> "Good night" }
    }

    fun lines(i: BriefingInput): List<String> = buildList {
        val time = SimpleDateFormat("HH:mm", Locale.getDefault())
        i.weather?.let { w ->
            add("${w.description}, ${w.tempC.toInt()}°" + (if (w.maxC != null && w.minC != null) " (${w.minC.toInt()}°–${w.maxC.toInt()}°)" else "") +
                (w.rainChance?.takeIf { it >= 40 }?.let { " · $it% chance of rain" } ?: ""))
        }
        val endOfDay = Calendar.getInstance().apply { timeInMillis = i.now; set(Calendar.HOUR_OF_DAY, 23); set(Calendar.MINUTE, 59) }.timeInMillis
        val today = i.events.filter { it.begin <= endOfDay }
        when {
            today.isEmpty() && i.events.isEmpty() -> {}
            today.isEmpty() -> add("Nothing on your calendar for the rest of today")
            else -> add("${today.size} event${if (today.size > 1) "s" else ""} today · next: ${today.first().title}" +
                (if (!today.first().allDay) " at ${time.format(Date(today.first().begin))}" else ""))
        }
        val important = i.tasks.count { it.important }
        val overdue = i.tasks.count { it.dueAt != null && it.dueAt < i.now }
        if (i.tasks.isEmpty()) add("No open tasks. A clear list")
        else add("${i.tasks.size} open task${if (i.tasks.size > 1) "s" else ""}" +
            (if (important > 0) " · $important important" else "") + (if (overdue > 0) " · $overdue overdue" else ""))
        i.reminders.firstOrNull { it.triggerAt in i.now..endOfDay }?.let { add("Reminder at ${time.format(Date(it.triggerAt))}: ${it.text}") }
        i.device?.let { d ->
            val b = d.battery
            add("Battery ${b.percent}%" + (if (b.charging) " · charging" else "") +
                (if (b.temperatureC >= 40f) " · running warm" else "") +
                " · ${(100 - d.storage.usedFraction * 100).toInt()}% storage free")
        }
    }

    fun spoken(i: BriefingInput): String =
        "${greeting(i.now)}${if (i.name.isNotBlank()) ", ${i.name}" else ""}. " + lines(i).joinToString(". ") + "."

    /** Text sent to Claude ONLY when you tap "Ask Claude for a briefing" and confirm. */
    fun aiPrompt(i: BriefingInput, includeAgenda: Boolean): String = buildString {
        append("Give me a short, motivating plan for the rest of my day (max ~150 words). ")
        append("Suggest an order for my tasks and one productivity tip.\n\n")
        i.weather?.let { append("Weather: ${it.description}, ${it.tempC.toInt()}°C\n") }
        if (includeAgenda) {
            if (i.tasks.isNotEmpty()) append("Open tasks:\n" + i.tasks.take(12).joinToString("\n") { "- ${it.title}${if (it.important) " (important)" else ""}" } + "\n")
            if (i.events.isNotEmpty()) {
                val t = SimpleDateFormat("EEE HH:mm", Locale.getDefault())
                append("Upcoming events:\n" + i.events.take(8).joinToString("\n") { "- ${it.title} (${if (it.allDay) "all day" else t.format(Date(it.begin))})" } + "\n")
            }
        } else append("(Task and calendar details not shared. Give general guidance.)\n")
    }
}
