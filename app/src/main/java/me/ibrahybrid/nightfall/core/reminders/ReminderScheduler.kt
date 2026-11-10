package me.ibrahybrid.nightfall.core.reminders

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import me.ibrahybrid.nightfall.core.data.ReminderEntity
import me.ibrahybrid.nightfall.core.data.Repeat
import java.util.Calendar

class ReminderScheduler(private val context: Context) {
    private val am = context.getSystemService(AlarmManager::class.java)

    /** True if you granted "Alarms & reminders" special access; otherwise reminders may fire a few minutes late. */
    fun canExact(): Boolean = am.canScheduleExactAlarms()

    fun schedule(r: ReminderEntity) {
        if (!r.active) { cancel(r.id); return }
        set(r.triggerAt, pending(ACTION_REMINDER, r.id.toInt(), r.id))
    }

    fun cancel(id: Long) = am.cancel(pending(ACTION_REMINDER, id.toInt(), id))

    fun scheduleDaily(kind: String, minutesOfDay: Int) {
        set(nextDaily(minutesOfDay, System.currentTimeMillis()), pending(kind, codeFor(kind), 0))
    }

    fun cancelDaily(kind: String) = am.cancel(pending(kind, codeFor(kind), 0))

    private fun set(at: Long, pi: PendingIntent) {
        if (canExact()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }

    private fun pending(action: String, code: Int, id: Long): PendingIntent {
        val i = Intent(context, ReminderReceiver::class.java).setAction(action).putExtra(EXTRA_ID, id)
        return PendingIntent.getBroadcast(context, code, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private fun codeFor(kind: String) = when (kind) { ACTION_MORNING -> 2_000_000_001; ACTION_EVENING -> 2_000_000_002; else -> 2_000_000_003 }

    companion object {
        const val ACTION_REMINDER = "me.ibrahybrid.nightfall.REMINDER"
        const val ACTION_MORNING = "me.ibrahybrid.nightfall.MORNING"
        const val ACTION_EVENING = "me.ibrahybrid.nightfall.EVENING"
        const val EXTRA_ID = "id"

        fun nextDaily(minutesOfDay: Int, now: Long): Long {
            val c = Calendar.getInstance().apply {
                timeInMillis = now; set(Calendar.HOUR_OF_DAY, minutesOfDay / 60); set(Calendar.MINUTE, minutesOfDay % 60)
                set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
            }
            if (c.timeInMillis <= now) c.add(Calendar.DAY_OF_YEAR, 1)
            return c.timeInMillis
        }

        /** Next occurrence after [after] for repeating reminders, or null for one-off. */
        fun nextOccurrence(r: ReminderEntity, after: Long): Long? {
            if (r.repeat == Repeat.NONE) return null
            val c = Calendar.getInstance().apply { timeInMillis = r.triggerAt }
            while (c.timeInMillis <= after) {
                when (r.repeat) {
                    Repeat.DAILY -> c.add(Calendar.DAY_OF_YEAR, 1)
                    Repeat.WEEKLY -> c.add(Calendar.WEEK_OF_YEAR, 1)
                    Repeat.WEEKDAYS -> {
                        do { c.add(Calendar.DAY_OF_YEAR, 1) } while (c.get(Calendar.DAY_OF_WEEK) == Calendar.SATURDAY || c.get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY)
                    }
                    Repeat.NONE -> return null
                }
            }
            return c.timeInMillis
        }
    }
}
