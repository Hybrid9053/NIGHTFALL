package me.ibrahybrid.nightfall.ui

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.*
import androidx.navigation.navArgument
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.LaunchRequest
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.data.MemoryCategory
import me.ibrahybrid.nightfall.core.reminders.Notifications
import me.ibrahybrid.nightfall.core.voice.CommandParser
import me.ibrahybrid.nightfall.core.voice.Speaker
import me.ibrahybrid.nightfall.ui.ai.AiCenterScreen
import me.ibrahybrid.nightfall.ui.ai.ChatScreen
import me.ibrahybrid.nightfall.ui.automation.AutomationScreen
import me.ibrahybrid.nightfall.ui.home.HomeScreen
import me.ibrahybrid.nightfall.ui.life.LifeScreen
import me.ibrahybrid.nightfall.ui.memory.MemoryScreen
import me.ibrahybrid.nightfall.ui.settings.SettingsScreen
import me.ibrahybrid.nightfall.ui.theme.Nf
import android.net.Uri

private data class Tab(val route: String, val label: String, val icon: ImageVector)
private val tabs = listOf(
    Tab("home", "Home", Icons.Outlined.NightsStay),
    Tab("ai", "AI Center", Icons.Outlined.AutoAwesome),
    Tab("life", "Life", Icons.Outlined.SpaceDashboard),
    Tab("memory", "Memory", Icons.Outlined.Bookmarks),
)

/** Global actions any screen can trigger. */
class NfActions(
    val voice: () -> Unit,
    val capture: (CaptureKind, String) -> Unit,
    val ask: (String) -> Unit,
    val openChat: (Long) -> Unit,
    val navigate: (String) -> Unit,
    val runText: (String) -> Unit,
    val toast: (String) -> Unit,
)

@Composable
fun NightfallRoot(requests: MutableStateFlow<LaunchRequest?>) {
    val context = LocalContext.current
    val c = context.container
    val nav = rememberNavController()
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val executor = remember { CommandExecutor(c) }
    val speaker = remember { lazy { Speaker(context) } }
    val settings by c.settings.flow.collectAsState(initial = null)
    DisposableEffect(Unit) { onDispose { if (speaker.isInitialized()) speaker.value.shutdown() } }

    var capture by remember { mutableStateOf<Pair<CaptureKind, String>?>(null) }
    var shared by remember { mutableStateOf<String?>(null) }
    var spokeFromVoice by remember { mutableStateOf(false) }

    val notifPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!granted) scope.launch { snackbar.showSnackbar("Notifications are off, so reminders won't show. You can enable them in Settings.") }
    }

    fun openChat(id: Long, prefill: String = "") = nav.navigate("chat/$id?prefill=${Uri.encode(prefill)}")

    fun runText(text: String, fromVoice: Boolean) {
        scope.launch {
            val out = executor.run(CommandParser.parse(text))
            if (out.askClaude != null) { openChat(-1, out.askClaude); return@launch }
            if (out.needsNotificationPermission && !Notifications.canPost(context)) notifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            if (fromVoice || settings?.speakReplies == true) speaker.value.speak(out.message)
            snackbar.showSnackbar(out.message)
        }
    }

    val voiceLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        if (r.resultCode == Activity.RESULT_OK) {
            val heard = r.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!heard.isNullOrBlank()) { spokeFromVoice = true; runText(heard, fromVoice = true) }
        }
    }
    fun startVoice() {
        val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak to NIGHTFALL")
        runCatching { voiceLauncher.launch(i) }.onFailure { scope.launch { snackbar.showSnackbar("No speech recognition service is available.") } }
    }

    val actions = remember {
        NfActions(
            voice = { startVoice() },
            capture = { k, t -> capture = k to t },
            ask = { text -> openChat(-1, text) },
            openChat = { id -> openChat(id) },
            navigate = { r -> nav.navigate(r) },
            runText = { t -> runText(t, false) },
            toast = { m -> scope.launch { snackbar.showSnackbar(m) } },
        )
    }

    // Requests from shortcuts / tile / share sheet / notifications
    val req by requests.collectAsState()
    LaunchedEffect(req) {
        when (val r = req) {
            null -> {}
            LaunchRequest.NewNote -> capture = CaptureKind.NOTE to ""
            LaunchRequest.NewTask -> capture = CaptureKind.TASK to ""
            LaunchRequest.Ask -> openChat(-1)
            LaunchRequest.Voice -> startVoice()
            LaunchRequest.OpenTasks -> nav.navigate("life?tab=1")
            LaunchRequest.OpenReminders -> nav.navigate("life?tab=3")
            is LaunchRequest.Shared -> shared = r.text
        }
        if (req != null) requests.value = null
    }

    LaunchedEffect(Unit) {
        c.repo.ensureDefaultPrompts()
        c.automation.apply(c.settings.current())
    }

    val backStack by nav.currentBackStackEntryAsState()
    val route = backStack?.destination?.route ?: "home"
    val showBar = tabs.any { route.startsWith(it.route) } && !route.startsWith("chat")

    Scaffold(
        containerColor = Nf.Black,
        snackbarHost = { SnackbarHost(snackbar) { Snackbar(it, containerColor = Nf.CardHigh, contentColor = Nf.Platinum) } },
        bottomBar = {
            AnimatedVisibility(showBar, enter = fadeIn(), exit = fadeOut()) {
                NavigationBar(containerColor = Nf.Black, tonalElevation = 0.dp, modifier = Modifier.background(Nf.Black)) {
                    tabs.forEach { t ->
                        NavigationBarItem(
                            selected = route.startsWith(t.route),
                            onClick = {
                                nav.navigate(t.route) {
                                    popUpTo(nav.graph.findStartDestination().id) { saveState = true }
                                    launchSingleTop = true; restoreState = true
                                }
                            },
                            icon = { Icon(t.icon, t.label) },
                            label = { Text(t.label, style = MaterialTheme.typography.labelMedium) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = Nf.Black, selectedTextColor = Nf.Platinum, indicatorColor = Nf.Platinum,
                                unselectedIconColor = Nf.TextMuted, unselectedTextColor = Nf.TextMuted,
                            ),
                        )
                    }
                }
            }
        },
    ) { pad ->
        NavHost(
            nav, startDestination = "home", modifier = Modifier.padding(pad),
            enterTransition = { fadeIn(tween(220)) }, exitTransition = { fadeOut(tween(160)) },
        ) {
            composable("home") { HomeScreen(actions) }
            composable("ai") { AiCenterScreen(actions) }
            composable("life?tab={tab}", arguments = listOf(navArgument("tab") { type = NavType.IntType; defaultValue = 0 })) {
                LifeScreen(actions, initialTab = it.arguments?.getInt("tab") ?: 0)
            }
            composable("memory") { MemoryScreen(actions) }
            composable("settings") { SettingsScreen(actions, onBack = { nav.popBackStack() }) }
            composable("automations") { AutomationScreen(actions, onBack = { nav.popBackStack() }) }
            composable(
                "chat/{id}?prefill={prefill}",
                arguments = listOf(navArgument("id") { type = NavType.LongType }, navArgument("prefill") { type = NavType.StringType; defaultValue = "" }),
            ) {
                ChatScreen(
                    conversationId = it.arguments?.getLong("id") ?: -1,
                    prefill = it.arguments?.getString("prefill").orEmpty(),
                    actions = actions,
                    speakReplies = (settings?.speakReplies == true) || spokeFromVoice,
                    speak = { t -> speaker.value.speak(t) },
                    onBack = { spokeFromVoice = false; nav.popBackStack() },
                )
            }
        }
    }

    capture?.let { (kind, text) ->
        QuickCaptureSheet(kind, text, onDismiss = { capture = null }) { r ->
            capture = null
            scope.launch {
                when (r.kind) {
                    CaptureKind.TASK -> c.repo.addTask(r.title, r.important)
                    CaptureKind.NOTE -> c.repo.addNote(r.title, r.body)
                    CaptureKind.MEMORY -> c.repo.addMemory(r.category, r.title, r.body, r.share)
                    CaptureKind.REMINDER -> {
                        c.repo.addReminder(r.title, r.at, r.repeat)
                        if (!Notifications.canPost(context)) notifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                }
                snackbar.showSnackbar("${r.kind.label} saved.")
            }
        }
    }
    shared?.let { text ->
        ShareSheet(text, onDismiss = { shared = null },
            onNote = { shared = null; scope.launch { c.repo.addNote("", text); snackbar.showSnackbar("Saved as note.") } },
            onMemory = { shared = null; scope.launch { c.repo.addMemory(MemoryCategory.FACT, "", text, false); snackbar.showSnackbar("Saved to memory.") } },
            onTask = { shared = null; scope.launch { c.repo.addTask(text.take(200)); snackbar.showSnackbar("Task added.") } },
            onSummarize = { shared = null; openChat(-1, "Summarize the following in 5 bullet points, then one line on what I should do next:\n\n$text") },
        )
    }
}
