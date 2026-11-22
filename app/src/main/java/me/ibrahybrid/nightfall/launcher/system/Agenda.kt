package me.ibrahybrid.nightfall.launcher.system

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract

data class AgendaEvent(val eventId: Long, val title: String, val begin: Long, val end: Long, val allDay: Boolean)

/** Reads upcoming events from the phone's calendar provider. Only with READ_CALENDAR granted by the user. */
object Agenda {

    fun hasPermission(context: Context) =
        context.checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED

    fun upcoming(context: Context, days: Int = 7, limit: Int = 6): List<AgendaEvent> {
        if (!hasPermission(context)) return emptyList()
        val now = System.currentTimeMillis()
        val uri = CalendarContract.Instances.CONTENT_URI.buildUpon().also {
            ContentUris.appendId(it, now - 12 * 3600_000L) // include all-day events of today
            ContentUris.appendId(it, now + days * 86_400_000L)
        }.build()
        val projection = arrayOf(
            CalendarContract.Instances.EVENT_ID,
            CalendarContract.Instances.TITLE,
            CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.END,
            CalendarContract.Instances.ALL_DAY,
        )
        val out = ArrayList<AgendaEvent>()
        runCatching {
            context.contentResolver.query(
                uri, projection,
                "${CalendarContract.Instances.VISIBLE} = 1",
                null, "${CalendarContract.Instances.BEGIN} ASC",
            )?.use { c ->
                while (c.moveToNext() && out.size < limit) {
                    val allDay = c.getInt(4) == 1
                    val end = c.getLong(3)
                    if (!allDay && end < now) continue
                    if (allDay && end <= startOfTodayUtc(now)) continue
                    out += AgendaEvent(c.getLong(0), c.getString(1).orEmpty().ifBlank { "(No title)" }, c.getLong(2), end, allDay)
                }
            }
        }
        return out
    }

    /** All-day instances are stored in UTC midnight boundaries. */
    private fun startOfTodayUtc(now: Long): Long {
        val local = java.time.LocalDate.now()
        return local.atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli().coerceAtMost(now)
    }
}
