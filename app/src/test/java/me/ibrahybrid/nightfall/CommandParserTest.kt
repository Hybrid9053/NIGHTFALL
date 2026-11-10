package me.ibrahybrid.nightfall

import me.ibrahybrid.nightfall.core.data.ReminderEntity
import me.ibrahybrid.nightfall.core.data.Repeat
import me.ibrahybrid.nightfall.core.reminders.ReminderScheduler
import me.ibrahybrid.nightfall.core.voice.Command
import me.ibrahybrid.nightfall.core.voice.CommandParser
import org.junit.Assert.*
import org.junit.Test
import java.util.Calendar

class CommandParserTest {
    // Sunday 8 Nov 2026, 14:00 local
    private val now = Calendar.getInstance().apply { set(2026, Calendar.NOVEMBER, 8, 14, 0, 0); set(Calendar.MILLISECOND, 0) }.timeInMillis
    private fun cal(t: Long) = Calendar.getInstance().apply { timeInMillis = t }

    @Test fun remindInMinutes() {
        val c = CommandParser.parse("remind me to call mum in 20 minutes", now) as Command.Remind
        assertEquals("Call mum", c.text); assertEquals(now + 20 * 60_000, c.atMillis)
    }

    @Test fun remindInAnHour() {
        val c = CommandParser.parse("Remind me to stretch in an hour", now) as Command.Remind
        assertEquals(now + 3_600_000, c.atMillis)
    }

    @Test fun remindAtPmToday() {
        val c = CommandParser.parse("remind me to pay rent at 5pm", now) as Command.Remind
        assertEquals("Pay rent", c.text)
        assertEquals(17, cal(c.atMillis).get(Calendar.HOUR_OF_DAY)); assertEquals(8, cal(c.atMillis).get(Calendar.DAY_OF_MONTH))
    }

    @Test fun remindAtPastTimeRollsToTomorrow() {
        val c = CommandParser.parse("remind me to walk at 9:30", now) as Command.Remind
        assertEquals(9, cal(c.atMillis).get(Calendar.HOUR_OF_DAY)); assertEquals(30, cal(c.atMillis).get(Calendar.MINUTE))
        assertEquals(9, cal(c.atMillis).get(Calendar.DAY_OF_MONTH))
    }

    @Test fun remindTomorrowAt() {
        val c = CommandParser.parse("remind me to call the bank tomorrow at 10am", now) as Command.Remind
        assertEquals("Call the bank", c.text); assertEquals(9, cal(c.atMillis).get(Calendar.DAY_OF_MONTH)); assertEquals(10, cal(c.atMillis).get(Calendar.HOUR_OF_DAY))
    }

    @Test fun remindTomorrowOnly() {
        val c = CommandParser.parse("remind me to submit report tomorrow", now) as Command.Remind
        assertEquals(9, cal(c.atMillis).get(Calendar.HOUR_OF_DAY)); assertEquals(9, cal(c.atMillis).get(Calendar.DAY_OF_MONTH))
    }

    @Test fun reminderWithoutTimeFallsBackToAsk() {
        assertTrue(CommandParser.parse("remind me to buy milk", now) is Command.Ask)
    }

    @Test fun notesTasksMemory() {
        assertEquals(Command.AddNote("Wifi password is on the router"), CommandParser.parse("note wifi password is on the router"))
        assertEquals(Command.AddTask("Buy bread", false), CommandParser.parse("add task buy bread"))
        assertEquals(Command.AddTask("Finish proposal", true), CommandParser.parse("important task finish proposal"))
        assertEquals(Command.Remember("I prefer meetings after 10am"), CommandParser.parse("remember that I prefer meetings after 10am"))
    }

    @Test fun deviceAndBriefing() {
        assertEquals(Command.Battery, CommandParser.parse("battery"))
        assertEquals(Command.Storage, CommandParser.parse("How much storage"))
        assertEquals(Command.Briefing, CommandParser.parse("brief me"))
    }

    @Test fun openApp() { assertEquals(Command.OpenApp("Whatsapp"), CommandParser.parse("open whatsapp")) }

    @Test fun questionsGoToClaude() {
        assertTrue(CommandParser.parse("what is the capital of Tanzania?") is Command.Ask)
        assertTrue(CommandParser.parse("notebook recommendations for travel") is Command.Ask)
        assertTrue(CommandParser.parse("open source licences explained in detail please") is Command.Ask)
    }

    @Test fun repeatingReminders() {
        val daily = ReminderEntity(id = 1, text = "x", triggerAt = now, repeat = Repeat.DAILY)
        assertEquals(now + 24 * 3_600_000, ReminderScheduler.nextOccurrence(daily, now))
        // Friday 13 Nov 2026 09:00 → next weekday is Monday 16
        val fri = Calendar.getInstance().apply { set(2026, Calendar.NOVEMBER, 13, 9, 0, 0); set(Calendar.MILLISECOND, 0) }.timeInMillis
        val wk = ReminderEntity(id = 2, text = "x", triggerAt = fri, repeat = Repeat.WEEKDAYS)
        assertEquals(16, cal(ReminderScheduler.nextOccurrence(wk, fri)!!).get(Calendar.DAY_OF_MONTH))
        assertNull(ReminderScheduler.nextOccurrence(daily.copy(repeat = Repeat.NONE), now))
    }
}
