package me.ibrahybrid.nightfall.launcher

import android.Manifest
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import me.ibrahybrid.nightfall.launcher.ui.settings.SettingsScreen
import me.ibrahybrid.nightfall.launcher.ui.theme.NightfallTheme

/** "NIGHTFALL Launcher" app icon: settings, preview, and the switch to Android's default-home screen. */
class SettingsActivity : ComponentActivity() {

    /** Bumped on resume/permission results so status rows re-read system state. */
    var refreshTick by mutableIntStateOf(0)
        private set

    private val calendarPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { refreshTick++ }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
        super.onCreate(savedInstanceState)
        setContent {
            val config by launcher.store.state.collectAsStateWithLifecycle()
            NightfallTheme(config.settings) { SettingsScreen(this, config, refreshTick) }
        }
    }

    override fun onResume() { super.onResume(); refreshTick++ }

    fun requestCalendar() = calendarPermission.launch(Manifest.permission.READ_CALENDAR)

    fun previewHome() = startActivity(Intent(this, HomeActivity::class.java))
}
