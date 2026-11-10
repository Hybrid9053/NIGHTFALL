package me.ibrahybrid.nightfall

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import kotlinx.coroutines.flow.MutableStateFlow
import me.ibrahybrid.nightfall.ui.NightfallRoot
import me.ibrahybrid.nightfall.ui.theme.NightfallTheme

/** One-shot requests coming from shortcuts, the voice tile, notifications or the share sheet. */
sealed interface LaunchRequest {
    data object NewNote : LaunchRequest
    data object NewTask : LaunchRequest
    data object Ask : LaunchRequest
    data object Voice : LaunchRequest
    data object OpenTasks : LaunchRequest
    data object OpenReminders : LaunchRequest
    data class Shared(val text: String) : LaunchRequest
}

class MainActivity : ComponentActivity() {
    val launchRequests = MutableStateFlow<LaunchRequest?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
        )
        handle(intent)
        setContent { NightfallTheme { NightfallRoot(launchRequests) } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    private fun handle(intent: Intent?) {
        launchRequests.value = when (intent?.action) {
            "me.ibrahybrid.nightfall.NEW_NOTE" -> LaunchRequest.NewNote
            "me.ibrahybrid.nightfall.NEW_TASK" -> LaunchRequest.NewTask
            "me.ibrahybrid.nightfall.ASK" -> LaunchRequest.Ask
            "me.ibrahybrid.nightfall.VOICE" -> LaunchRequest.Voice
            "me.ibrahybrid.nightfall.OPEN_TASKS" -> LaunchRequest.OpenTasks
            "me.ibrahybrid.nightfall.OPEN_REMINDERS" -> LaunchRequest.OpenReminders
            Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)?.takeIf { it.isNotBlank() }?.let { LaunchRequest.Shared(it) }
            else -> launchRequests.value
        }
    }
}
