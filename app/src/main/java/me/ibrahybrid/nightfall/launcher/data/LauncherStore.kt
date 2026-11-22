package me.ibrahybrid.nightfall.launcher.data

import android.content.Context
import android.util.AtomicFile
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json
import java.io.File

/**
 * Holds the whole launcher configuration (settings + layout) in memory and persists it
 * as one JSON file in the app's private storage. Writes are atomic (AtomicFile), so a crash
 * or power loss never leaves a half-written layout.
 */
class LauncherStore(context: Context, private val scope: CoroutineScope) {

    private val file = AtomicFile(File(context.filesDir, "launcher.json"))
    private val _state = MutableStateFlow(load())
    val state: StateFlow<LauncherConfig> = _state.asStateFlow()
    val value: LauncherConfig get() = _state.value

    private var saveJob: Job? = null

    /**
     * Applies [change] and normalises the result (bounds, overlaps, dock length).
     * Returns false, and changes nothing, if the result would no longer fit on the home screen
     * (for example a smaller grid while all pages are full): items are never dropped silently.
     */
    @Synchronized
    fun update(change: (LauncherConfig) -> LauncherConfig): Boolean {
        val changed = change(_state.value)
        val next = Layout.normalize(changed)
        if (Layout.itemCount(next) < Layout.itemCount(changed)) {
            Log.w(TAG, "change rejected: the home screen is full")
            rejected.tryEmit(Unit)
            return false
        }
        if (next == _state.value) return true
        _state.value = next
        scheduleSave()
        return true
    }

    fun updateSettings(change: (LauncherSettings) -> LauncherSettings) = update { it.copy(settings = change(it.settings)) }

    /** Fires when a change was refused because everything would not fit any more. */
    val rejected = MutableSharedFlow<Unit>(extraBufferCapacity = 1)

    private fun scheduleSave() {
        saveJob?.cancel()
        saveJob = scope.launch(Dispatchers.IO) {
            delay(300)
            save(_state.value)
        }
    }

    /** Flush immediately (called when the launcher goes to the background). */
    fun flush() {
        saveJob?.cancel()
        scope.launch(Dispatchers.IO) { save(_state.value) }
    }

    @Synchronized
    private fun save(config: LauncherConfig) {
        val out = try { file.startWrite() } catch (e: Exception) { Log.e(TAG, "save failed", e); return }
        try {
            out.write(json.encodeToString(LauncherConfig.serializer(), config).toByteArray())
            file.finishWrite(out)
        } catch (e: Exception) {
            file.failWrite(out)
            Log.e(TAG, "save failed", e)
        }
    }

    private fun load(): LauncherConfig = try {
        if (!file.baseFile.exists()) LauncherConfig()
        else Layout.normalize(json.decodeFromString(LauncherConfig.serializer(), String(file.readFully())))
    } catch (e: Exception) {
        // A corrupt file must never brick the home screen: start fresh, keep the bad copy for inspection.
        Log.e(TAG, "load failed, starting with a fresh layout", e)
        runCatching { file.baseFile.copyTo(File(file.baseFile.path + ".corrupt"), overwrite = true) }
        LauncherConfig()
    }

    companion object {
        private const val TAG = "NightfallStore"
        val json = Json { ignoreUnknownKeys = true; encodeDefaults = true; coerceInputValues = true }
    }
}
