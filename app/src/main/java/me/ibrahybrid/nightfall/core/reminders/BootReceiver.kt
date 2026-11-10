package me.ibrahybrid.nightfall.core.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.container

/** Re-arms your reminders and enabled automations after a restart or app update. Does nothing else. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED && intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                val c = context.container
                val now = System.currentTimeMillis()
                c.db.reminders().active().forEach { r ->
                    if (r.triggerAt < now) {
                        val next = ReminderScheduler.nextOccurrence(r, now)
                        if (next != null) c.repo.updateReminder(r.copy(triggerAt = next))
                        else c.repo.updateReminder(r.copy(active = false))
                    } else c.reminders.schedule(r)
                }
                c.automation.apply(c.settings.current())
            } finally { pending.finish() }
        }
    }
}
