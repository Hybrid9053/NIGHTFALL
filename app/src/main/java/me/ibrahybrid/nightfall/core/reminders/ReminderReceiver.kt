package me.ibrahybrid.nightfall.core.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.briefing.BriefingBuilder
import me.ibrahybrid.nightfall.core.briefing.BriefingInput

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try { handle(context, intent) } finally { pending.finish() }
        }
    }

    private suspend fun handle(context: Context, intent: Intent) {
        val c = context.container
        when (intent.action) {
            ReminderScheduler.ACTION_REMINDER -> {
                val id = intent.getLongExtra(ReminderScheduler.EXTRA_ID, -1)
                val r = c.db.reminders().get(id) ?: return
                if (!r.active) return
                Notifications.post(context, id.toInt(), Notifications.CH_REMINDERS, "Reminder", r.text, "me.ibrahybrid.nightfall.OPEN_REMINDERS")
                val next = ReminderScheduler.nextOccurrence(r, System.currentTimeMillis())
                if (next != null) c.repo.updateReminder(r.copy(triggerAt = next)) else c.repo.updateReminder(r.copy(active = false))
            }
            ReminderScheduler.ACTION_MORNING -> {
                val s = c.settings.current()
                if (!s.autoMorning) return
                val input = BriefingInput(
                    s.userName, System.currentTimeMillis(), c.db.tasks().open(), c.calendar.upcoming(), c.db.reminders().active(),
                    runCatching { if (s.lat != null && s.lon != null) c.weather.current(s.cityLabel, s.lat, s.lon) else null }.getOrNull(),
                    c.device.snapshot(),
                )
                Notifications.post(context, 7001, Notifications.CH_BRIEFING,
                    "${BriefingBuilder.greeting()}${if (s.userName.isNotBlank()) ", ${s.userName}" else ""}",
                    BriefingBuilder.lines(input).joinToString("\n"))
                c.reminders.scheduleDaily(ReminderScheduler.ACTION_MORNING, s.morningMinutes)
            }
            ReminderScheduler.ACTION_EVENING -> {
                val s = c.settings.current()
                if (!s.autoEvening) return
                val startOfDay = java.util.Calendar.getInstance().apply { set(java.util.Calendar.HOUR_OF_DAY, 0); set(java.util.Calendar.MINUTE, 0) }.timeInMillis
                val done = c.db.tasks().completedSince(startOfDay)
                val open = c.db.tasks().open().size
                Notifications.post(context, 7002, Notifications.CH_BRIEFING, "Evening review",
                    "You completed $done task${if (done == 1) "" else "s"} today. $open still open. Take a minute to pick tomorrow's top three.",
                    "me.ibrahybrid.nightfall.OPEN_TASKS")
                c.reminders.scheduleDaily(ReminderScheduler.ACTION_EVENING, s.eveningMinutes)
            }
        }
    }
}
