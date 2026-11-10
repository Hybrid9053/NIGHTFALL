package me.ibrahybrid.nightfall.core.automation

import android.content.Context
import androidx.work.*
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.data.Settings
import me.ibrahybrid.nightfall.core.device.asGb
import me.ibrahybrid.nightfall.core.reminders.Notifications
import me.ibrahybrid.nightfall.core.reminders.ReminderScheduler
import java.util.concurrent.TimeUnit

/** Describes each automation so the UI can explain it BEFORE you enable it. */
data class AutomationSpec(
    val key: String,
    val title: String,
    val what: String,
    val why: String,
    val permissions: String,
    val risks: String,
    val undo: String,
)

object AutomationCatalog {
    val morning = AutomationSpec(
        "morning", "Morning briefing",
        what = "Posts one notification each morning at the time you choose with weather, today's events, open tasks and battery.",
        why = "Start the day knowing what matters without opening any app.",
        permissions = "Notifications. Optional: Alarms & reminders (exact time).",
        risks = "None to the phone. Uses one alarm per day; negligible battery.",
        undo = "Turn the switch off. The alarm is cancelled immediately.",
    )
    val evening = AutomationSpec(
        "evening", "Evening review",
        what = "Posts one notification each evening with how many tasks you completed and how many remain.",
        why = "A short daily review is the simplest productivity habit.",
        permissions = "Notifications.",
        risks = "None to the phone. One alarm per day.",
        undo = "Turn the switch off.",
    )
    val battery = AutomationSpec(
        "battery", "Battery care suggestions",
        what = "Every ~2 hours checks battery level and temperature (read-only). If battery ≤ 20% and not charging, or the phone is ≥ 42°C, posts a quiet suggestion (max once per 6 hours).",
        why = "Your audit showed the phone running warm (≈40°C). Early warnings help protect battery health.",
        permissions = "Notifications. Uses Android WorkManager (background job, system-scheduled).",
        risks = "Never changes any setting. A periodic job costs very little battery; Android batches it with other work.",
        undo = "Turn the switch off. The background job is cancelled.",
    )
    val storage = AutomationSpec(
        "storage", "Storage watch",
        what = "With the same periodic check, warns you if free storage drops below 10% (max once per day).",
        why = "Low storage slows Android down and can break updates.",
        permissions = "Notifications. WorkManager (shared with Battery care).",
        risks = "Read-only. Never deletes anything.",
        undo = "Turn the switch off.",
    )
}

class AutomationEngine(private val context: Context) {
    private val scheduler get() = context.container.reminders

    /** Make the system state match your settings. Called on toggle, app start and boot. */
    fun apply(s: Settings) {
        if (s.autoMorning) scheduler.scheduleDaily(ReminderScheduler.ACTION_MORNING, s.morningMinutes) else scheduler.cancelDaily(ReminderScheduler.ACTION_MORNING)
        if (s.autoEvening) scheduler.scheduleDaily(ReminderScheduler.ACTION_EVENING, s.eveningMinutes) else scheduler.cancelDaily(ReminderScheduler.ACTION_EVENING)
        val wm = WorkManager.getInstance(context)
        if (s.autoBatteryCare || s.autoStorageWatch) {
            val req = PeriodicWorkRequestBuilder<DeviceCheckWorker>(2, TimeUnit.HOURS, 30, TimeUnit.MINUTES).build()
            wm.enqueueUniquePeriodicWork(DeviceCheckWorker.NAME, ExistingPeriodicWorkPolicy.KEEP, req)
        } else wm.cancelUniqueWork(DeviceCheckWorker.NAME)
    }
}

class DeviceCheckWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val c = applicationContext.container
        val s = c.settings.current()
        val prefs = applicationContext.getSharedPreferences("nf_automation", Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        val snap = c.device.snapshot()
        if (s.autoBatteryCare && now - prefs.getLong("battery_last", 0) > 6 * 3600_000L) {
            val b = snap.battery
            val msg = when {
                !b.charging && b.percent <= 20 -> "Battery at ${b.percent}%. Consider Power saving from the quick panel."
                b.temperatureC >= 42f -> "Phone is hot (${b.temperatureC.toInt()}°C). Close heavy apps and avoid charging while gaming."
                else -> null
            }
            if (msg != null) {
                Notifications.post(applicationContext, 7101, Notifications.CH_DEVICE, "Battery care", msg)
                prefs.edit().putLong("battery_last", now).apply()
            }
        }
        if (s.autoStorageWatch && now - prefs.getLong("storage_last", 0) > 24 * 3600_000L) {
            val st = snap.storage
            if (st.freeBytes.toDouble() / st.totalBytes < 0.10) {
                Notifications.post(applicationContext, 7102, Notifications.CH_DEVICE, "Storage is almost full",
                    "Only ${st.freeBytes.asGb()} free. Review large files in Settings › Storage.")
                prefs.edit().putLong("storage_last", now).apply()
            }
        }
        return Result.success()
    }

    companion object { const val NAME = "nf_device_check" }
}
