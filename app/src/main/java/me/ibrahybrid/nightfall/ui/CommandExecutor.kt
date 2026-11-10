package me.ibrahybrid.nightfall.ui

import me.ibrahybrid.nightfall.AppContainer
import me.ibrahybrid.nightfall.core.briefing.BriefingBuilder
import me.ibrahybrid.nightfall.core.briefing.BriefingInput
import me.ibrahybrid.nightfall.core.data.MemoryCategory
import me.ibrahybrid.nightfall.core.device.asGb
import me.ibrahybrid.nightfall.core.voice.Command
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class Outcome(val message: String, val askClaude: String? = null, val needsNotificationPermission: Boolean = false)

/** Runs on-device commands. Anything not recognised is handed to Claude (only when you send it). */
class CommandExecutor(private val c: AppContainer) {
    suspend fun run(cmd: Command): Outcome = when (cmd) {
        is Command.AddNote -> { c.repo.addNote("", cmd.text); Outcome("Note saved.") }
        is Command.AddTask -> { c.repo.addTask(cmd.text, cmd.important); Outcome("Task added: ${cmd.text}") }
        is Command.Remember -> { c.repo.addMemory(MemoryCategory.FACT, "", cmd.text, share = false); Outcome("Saved to memory (private).") }
        is Command.Remind -> {
            c.repo.addReminder(cmd.text, cmd.atMillis)
            val fmt = SimpleDateFormat("EEE HH:mm", Locale.getDefault())
            Outcome("Reminder set for ${fmt.format(Date(cmd.atMillis))}: ${cmd.text}", needsNotificationPermission = true)
        }
        is Command.OpenApp -> {
            val match = c.apps.launchable().firstOrNull { it.label.equals(cmd.name, true) }
                ?: c.apps.launchable().firstOrNull { it.label.contains(cmd.name, true) }
            if (match != null && c.apps.launch(match.packageName)) Outcome("Opening ${match.label}.") else Outcome("I couldn't find an app called “${cmd.name}”.")
        }
        Command.Battery -> c.device.battery().let { b ->
            Outcome("Battery ${b.percent}%${if (b.charging) ", charging" else ""}. Temperature ${b.temperatureC.toInt()}°C. Health: ${b.health}.")
        }
        Command.Storage -> c.device.storage().let { s -> Outcome("${s.freeBytes.asGb()} free of ${s.totalBytes.asGb()}.") }
        Command.Briefing -> {
            val s = c.settings.current()
            val w = runCatching { if (s.lat != null && s.lon != null) c.weather.current(s.cityLabel, s.lat, s.lon) else null }.getOrNull()
            Outcome(BriefingBuilder.spoken(BriefingInput(s.userName, System.currentTimeMillis(), c.db.tasks().open(), c.calendar.upcoming(), c.db.reminders().active(), w, c.device.snapshot())))
        }
        is Command.Ask -> Outcome("", askClaude = cmd.text)
    }
}
