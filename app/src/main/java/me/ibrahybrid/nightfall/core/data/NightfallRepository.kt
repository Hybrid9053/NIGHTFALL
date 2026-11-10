package me.ibrahybrid.nightfall.core.data

import android.content.Context
import me.ibrahybrid.nightfall.core.reminders.ReminderScheduler
import me.ibrahybrid.nightfall.widget.WidgetSync

/** Writes that have side effects (alarms, widgets) go through here. */
class NightfallRepository(private val context: Context, private val db: NightfallDatabase, private val scheduler: ReminderScheduler) {

    suspend fun addTask(title: String, important: Boolean = false, dueAt: Long? = null): Long =
        db.tasks().insert(TaskEntity(title = title.trim(), important = important, dueAt = dueAt)).also { WidgetSync.refresh(context) }

    suspend fun updateTask(t: TaskEntity) { db.tasks().update(t); WidgetSync.refresh(context) }

    suspend fun toggleTask(t: TaskEntity) = updateTask(t.copy(done = !t.done, completedAt = if (!t.done) System.currentTimeMillis() else null))

    suspend fun deleteTask(t: TaskEntity) { db.tasks().delete(t); WidgetSync.refresh(context) }

    suspend fun clearDoneTasks() { db.tasks().clearDone(); WidgetSync.refresh(context) }

    suspend fun addNote(title: String, body: String): Long =
        db.notes().insert(NoteEntity(title = title.trim().ifEmpty { body.lineSequence().first().take(48) }, body = body.trim()))

    suspend fun addMemory(category: MemoryCategory, title: String, content: String, share: Boolean): Long =
        db.memories().insert(MemoryEntity(category = category, title = title.trim().ifEmpty { content.take(48) }, content = content.trim(), shareWithAi = share))

    suspend fun addReminder(text: String, at: Long, repeat: Repeat = Repeat.NONE): ReminderEntity {
        val r = ReminderEntity(text = text.trim(), triggerAt = at, repeat = repeat)
        val saved = r.copy(id = db.reminders().insert(r))
        scheduler.schedule(saved)
        WidgetSync.refresh(context)
        return saved
    }

    suspend fun updateReminder(r: ReminderEntity) {
        db.reminders().update(r)
        if (r.active) scheduler.schedule(r) else scheduler.cancel(r.id)
    }

    suspend fun deleteReminder(r: ReminderEntity) { scheduler.cancel(r.id); db.reminders().delete(r) }

    suspend fun ensureDefaultPrompts() {
        if (db.prompts().count() > 0) return
        listOf(
            "Summarize" to "Summarize the following in 5 bullet points, then one line on what I should do next:\n\n",
            "Plan my day" to "Help me plan the rest of my day. Here is what I need to get done:\n",
            "Improve writing" to "Rewrite this to be clear, warm and professional. Keep my meaning:\n\n",
            "Explain simply" to "Explain this simply, as if to a smart friend outside the field:\n\n",
            "Reply to message" to "Draft a short, polite reply to this message:\n\n",
            "Decide" to "Help me decide. List the options, key trade-offs, and give a recommendation:\n\n",
        ).forEach { (t, b) -> db.prompts().insert(PromptEntity(title = t, body = b, builtIn = true)) }
    }

    /** Erases ALL NIGHTFALL data on this phone (tasks, notes, memories, reminders, chats). */
    suspend fun eraseEverything() {
        db.reminders().active().forEach { scheduler.cancel(it.id) }
        db.tasks().deleteAll(); db.notes().deleteAll(); db.memories().deleteAll(); db.reminders().deleteAll()
        db.chat().deleteAllMessages(); db.chat().deleteAllConversations()
        WidgetSync.refresh(context)
    }
}
