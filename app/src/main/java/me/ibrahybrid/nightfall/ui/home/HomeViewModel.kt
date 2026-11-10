package me.ibrahybrid.nightfall.ui.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import me.ibrahybrid.nightfall.AppContainer
import me.ibrahybrid.nightfall.core.calendar.CalEvent
import me.ibrahybrid.nightfall.core.data.*
import me.ibrahybrid.nightfall.core.device.AppEntry
import me.ibrahybrid.nightfall.core.device.DeviceSnapshot
import me.ibrahybrid.nightfall.core.weather.Weather

data class SearchHit(val kind: String, val title: String, val detail: String)

data class HomeState(
    val now: Long = System.currentTimeMillis(),
    val settings: Settings = Settings(),
    val tasks: List<TaskEntity> = emptyList(),
    val notes: List<NoteEntity> = emptyList(),
    val reminders: List<ReminderEntity> = emptyList(),
    val events: List<CalEvent> = emptyList(),
    val calendarConnected: Boolean = false,
    val weather: Weather? = null,
    val weatherError: String? = null,
    val device: DeviceSnapshot? = null,
    val quickApps: List<AppEntry> = emptyList(),
    val hasClaudeKey: Boolean = false,
)

class HomeViewModel(private val c: AppContainer) : ViewModel() {
    private val now = MutableStateFlow(System.currentTimeMillis())
    private val extras = MutableStateFlow(HomeState())

    val state: StateFlow<HomeState> = combine(
        c.settings.flow, c.db.tasks().observeOpen(), c.db.notes().observeAll(),
        c.db.reminders().observeUpcoming(System.currentTimeMillis(), 5), combine(now, extras) { n, e -> n to e },
    ) { s, tasks, notes, rem, (n, e) ->
        e.copy(now = n, settings = s, tasks = tasks, notes = notes.take(3), reminders = rem)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), HomeState())

    private val _search = MutableStateFlow<List<SearchHit>>(emptyList())
    val search: StateFlow<List<SearchHit>> = _search

    init {
        viewModelScope.launch {
            while (true) {
                now.value = System.currentTimeMillis()
                delay(60_000 - (System.currentTimeMillis() % 60_000))
            }
        }
        refresh()
        viewModelScope.launch { c.settings.flow.map { Triple(it.lat, it.lon, it.quickApps) }.distinctUntilChanged().collect { refresh() } }
    }

    fun refresh() = viewModelScope.launch {
        val s = c.settings.current()
        val snapshot = withContext(Dispatchers.Default) { c.device.snapshot() }
        val events = withContext(Dispatchers.IO) { c.calendar.upcoming() }
        val apps = withContext(Dispatchers.IO) {
            val pkgs = s.quickApps.ifEmpty { c.apps.frequent().map { it.packageName }.ifEmpty { c.apps.defaultQuick() } }
            pkgs.mapNotNull { c.apps.entry(it) }.take(8)
        }
        extras.update { it.copy(device = snapshot, events = events, calendarConnected = c.calendar.hasPermission(), quickApps = apps, hasClaudeKey = c.claude.hasKey()) }
        if (s.lat != null && s.lon != null) {
            runCatching { c.weather.current(s.cityLabel, s.lat, s.lon) }
                .onSuccess { w -> extras.update { it.copy(weather = w, weatherError = null) } }
                .onFailure { extras.update { it.copy(weatherError = "Weather unavailable offline") } }
        } else extras.update { it.copy(weather = null) }
    }

    fun search(q: String) = viewModelScope.launch {
        if (q.isBlank() || q.length < 2) { _search.value = emptyList(); return@launch }
        val db = c.db
        _search.value = buildList {
            db.tasks().search(q).forEach { add(SearchHit("Task", it.title, if (it.done) "Done" else "Open")) }
            db.notes().search(q).forEach { add(SearchHit("Note", it.title, it.body.take(80))) }
            db.memories().search(q).forEach { add(SearchHit("Memory", it.title, it.content.take(80))) }
        }.take(12)
    }

    fun toggle(t: TaskEntity) = viewModelScope.launch { c.repo.toggleTask(t) }
    fun setName(n: String) = viewModelScope.launch { c.settings.setName(n) }
    fun launch(pkg: String) = c.apps.launch(pkg)
}
