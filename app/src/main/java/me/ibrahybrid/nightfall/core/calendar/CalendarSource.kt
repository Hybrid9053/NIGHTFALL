package me.ibrahybrid.nightfall.core.calendar

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract
import androidx.core.content.ContextCompat

data class CalEvent(val id: Long, val title: String, val begin: Long, val end: Long, val allDay: Boolean, val location: String?)

/**
 * Reads upcoming events from calendars in YOUR personal profile, only after you grant
 * READ_CALENDAR. Your work-profile calendar is not visible (your organization's policy
 * blocks cross-profile calendar access).
 */
class CalendarSource(private val context: Context) {
    fun hasPermission() = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED

    fun upcoming(hours: Int = 36, limit: Int = 8): List<CalEvent> {
        if (!hasPermission()) return emptyList()
        val now = System.currentTimeMillis()
        val uri = CalendarContract.Instances.CONTENT_URI.buildUpon().also {
            ContentUris.appendId(it, now - 60 * 60 * 1000)
            ContentUris.appendId(it, now + hours * 3600L * 1000)
        }.build()
        val proj = arrayOf(
            CalendarContract.Instances.EVENT_ID, CalendarContract.Instances.TITLE,
            CalendarContract.Instances.BEGIN, CalendarContract.Instances.END,
            CalendarContract.Instances.ALL_DAY, CalendarContract.Instances.EVENT_LOCATION,
        )
        val out = mutableListOf<CalEvent>()
        runCatching {
            context.contentResolver.query(uri, proj, null, null, "${CalendarContract.Instances.BEGIN} ASC")?.use { c ->
                while (c.moveToNext() && out.size < limit) {
                    val end = c.getLong(3)
                    if (end < now) continue
                    out += CalEvent(c.getLong(0), c.getString(1) ?: "(No title)", c.getLong(2), end, c.getInt(4) == 1, c.getString(5))
                }
            }
        }
        return out
    }
}
