package me.ibrahybrid.nightfall.core.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.RoomDatabase.JournalMode
import androidx.room.TypeConverter
import androidx.room.TypeConverters
import me.ibrahybrid.nightfall.core.security.Vault
import net.zetetic.database.sqlcipher.SupportOpenHelperFactory

class Converters {
    @TypeConverter fun fromCategory(c: MemoryCategory): String = c.name
    @TypeConverter fun toCategory(s: String): MemoryCategory = runCatching { MemoryCategory.valueOf(s) }.getOrDefault(MemoryCategory.NOTE)
    @TypeConverter fun fromRepeat(r: Repeat): String = r.name
    @TypeConverter fun toRepeat(s: String): Repeat = runCatching { Repeat.valueOf(s) }.getOrDefault(Repeat.NONE)
}

@Database(
    entities = [
        TaskEntity::class, NoteEntity::class, MemoryEntity::class, ReminderEntity::class,
        ConversationEntity::class, MessageEntity::class, PromptEntity::class,
    ],
    version = 1,
    exportSchema = true,
)
@TypeConverters(Converters::class)
abstract class NightfallDatabase : RoomDatabase() {
    abstract fun tasks(): TaskDao
    abstract fun notes(): NoteDao
    abstract fun memories(): MemoryDao
    abstract fun reminders(): ReminderDao
    abstract fun chat(): ChatDao
    abstract fun prompts(): PromptDao

    companion object {
        /**
         * Whole database is encrypted with SQLCipher; the passphrase is protected by the Android Keystore.
         *
         * SQLCipher runs PBKDF2 (256k iterations, ~1 s on this phone) every time a connection is opened,
         * and it does so while holding the connection-pool lock. In WAL mode Room lazily opens extra
         * reader connections, so the first concurrent query on a new screen stalled every other DB call
         * for ~1 s. TRUNCATE journal mode keeps a single connection, so the key is derived once per process.
         */
        fun create(context: Context, vault: Vault): NightfallDatabase {
            System.loadLibrary("sqlcipher")
            return Room.databaseBuilder(context, NightfallDatabase::class.java, "nightfall.db")
                .openHelperFactory(SupportOpenHelperFactory(vault.databasePassphrase()))
                .setJournalMode(JournalMode.TRUNCATE)
                .build()
        }
    }
}
