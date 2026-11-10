package me.ibrahybrid.nightfall.core.data

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface TaskDao {
    @Query("SELECT * FROM tasks ORDER BY done ASC, important DESC, CASE WHEN dueAt IS NULL THEN 1 ELSE 0 END, dueAt ASC, createdAt DESC")
    fun observeAll(): Flow<List<TaskEntity>>

    @Query("SELECT * FROM tasks WHERE done = 0 ORDER BY important DESC, CASE WHEN dueAt IS NULL THEN 1 ELSE 0 END, dueAt ASC, createdAt DESC")
    fun observeOpen(): Flow<List<TaskEntity>>

    @Query("SELECT * FROM tasks WHERE done = 0 ORDER BY important DESC, CASE WHEN dueAt IS NULL THEN 1 ELSE 0 END, dueAt ASC, createdAt DESC")
    suspend fun open(): List<TaskEntity>

    @Query("SELECT COUNT(*) FROM tasks WHERE done = 1 AND completedAt >= :since")
    fun observeCompletedSince(since: Long): Flow<Int>

    @Query("SELECT COUNT(*) FROM tasks WHERE done = 1 AND completedAt >= :since")
    suspend fun completedSince(since: Long): Int

    @Query("SELECT * FROM tasks WHERE title LIKE '%' || :q || '%' OR notes LIKE '%' || :q || '%' LIMIT 20")
    suspend fun search(q: String): List<TaskEntity>

    @Query("SELECT * FROM tasks WHERE id = :id")
    suspend fun get(id: Long): TaskEntity?

    @Insert suspend fun insert(t: TaskEntity): Long
    @Update suspend fun update(t: TaskEntity)
    @Delete suspend fun delete(t: TaskEntity)
    @Query("DELETE FROM tasks WHERE done = 1") suspend fun clearDone()
    @Query("DELETE FROM tasks") suspend fun deleteAll()
}

@Dao
interface NoteDao {
    @Query("SELECT * FROM notes ORDER BY pinned DESC, updatedAt DESC")
    fun observeAll(): Flow<List<NoteEntity>>

    @Query("SELECT * FROM notes WHERE title LIKE '%' || :q || '%' OR body LIKE '%' || :q || '%' ORDER BY updatedAt DESC LIMIT 20")
    suspend fun search(q: String): List<NoteEntity>

    @Insert suspend fun insert(n: NoteEntity): Long
    @Update suspend fun update(n: NoteEntity)
    @Delete suspend fun delete(n: NoteEntity)
    @Query("DELETE FROM notes") suspend fun deleteAll()
}

@Dao
interface MemoryDao {
    @Query("SELECT * FROM memories ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<MemoryEntity>>

    @Query("SELECT * FROM memories WHERE shareWithAi = 1 ORDER BY category, updatedAt DESC")
    suspend fun shareable(): List<MemoryEntity>

    @Query("SELECT COUNT(*) FROM memories WHERE shareWithAi = 1")
    fun observeShareableCount(): Flow<Int>

    @Query("SELECT * FROM memories WHERE title LIKE '%' || :q || '%' OR content LIKE '%' || :q || '%' ORDER BY updatedAt DESC LIMIT 20")
    suspend fun search(q: String): List<MemoryEntity>

    @Insert suspend fun insert(m: MemoryEntity): Long
    @Update suspend fun update(m: MemoryEntity)
    @Delete suspend fun delete(m: MemoryEntity)
    @Query("DELETE FROM memories") suspend fun deleteAll()
}

@Dao
interface ReminderDao {
    @Query("SELECT * FROM reminders ORDER BY active DESC, triggerAt ASC")
    fun observeAll(): Flow<List<ReminderEntity>>

    @Query("SELECT * FROM reminders WHERE active = 1 ORDER BY triggerAt ASC")
    suspend fun active(): List<ReminderEntity>

    @Query("SELECT * FROM reminders WHERE active = 1 AND triggerAt >= :from ORDER BY triggerAt ASC LIMIT :limit")
    fun observeUpcoming(from: Long, limit: Int): Flow<List<ReminderEntity>>

    @Query("SELECT * FROM reminders WHERE id = :id") suspend fun get(id: Long): ReminderEntity?
    @Insert suspend fun insert(r: ReminderEntity): Long
    @Update suspend fun update(r: ReminderEntity)
    @Delete suspend fun delete(r: ReminderEntity)
    @Query("DELETE FROM reminders") suspend fun deleteAll()
}

@Dao
interface ChatDao {
    @Query("SELECT * FROM conversations ORDER BY updatedAt DESC")
    fun observeConversations(): Flow<List<ConversationEntity>>

    @Query("SELECT * FROM conversations WHERE id = :id") suspend fun conversation(id: Long): ConversationEntity?
    @Query("SELECT * FROM messages WHERE conversationId = :id ORDER BY id ASC")
    fun observeMessages(id: Long): Flow<List<MessageEntity>>
    @Query("SELECT * FROM messages WHERE conversationId = :id ORDER BY id ASC")
    suspend fun messages(id: Long): List<MessageEntity>

    @Insert suspend fun insertConversation(c: ConversationEntity): Long
    @Update suspend fun updateConversation(c: ConversationEntity)
    @Insert suspend fun insertMessage(m: MessageEntity): Long
    @Query("DELETE FROM messages WHERE conversationId = :id") suspend fun deleteMessages(id: Long)
    @Query("DELETE FROM conversations WHERE id = :id") suspend fun deleteConversationRow(id: Long)
    @Query("DELETE FROM messages") suspend fun deleteAllMessages()
    @Query("DELETE FROM conversations") suspend fun deleteAllConversations()
}

@Dao
interface PromptDao {
    @Query("SELECT * FROM prompts ORDER BY builtIn DESC, title ASC")
    fun observeAll(): Flow<List<PromptEntity>>
    @Query("SELECT COUNT(*) FROM prompts") suspend fun count(): Int
    @Insert suspend fun insert(p: PromptEntity): Long
    @Delete suspend fun delete(p: PromptEntity)
}
