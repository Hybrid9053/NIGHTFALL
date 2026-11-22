package me.ibrahybrid.nightfall.launcher

import android.Manifest
import android.app.Activity
import android.appwidget.AppWidgetProviderInfo
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.launcher.data.WidgetItem
import me.ibrahybrid.nightfall.launcher.system.SystemActions
import me.ibrahybrid.nightfall.launcher.ui.home.HomeController
import me.ibrahybrid.nightfall.launcher.ui.home.HomeScreen
import me.ibrahybrid.nightfall.launcher.ui.theme.NightfallTheme
import kotlin.math.ceil

/**
 * The NIGHTFALL home screen. Android shows it when the Home button is pressed *only if* the
 * user picked NIGHTFALL as the default Home app. It can also be opened like a normal app
 * (preview) without changing anything.
 */
class HomeActivity : ComponentActivity() {

    lateinit var controller: HomeController; private set
    private var visible = false
    private var pending: PendingWidget? = null

    private data class PendingWidget(val id: Int, val info: AppWidgetProviderInfo, val page: Int)

    private val calendarPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        controller.agendaVersion++
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        controller = HomeController(this)

        // Free widget ids left behind by an interrupted setup.
        val inUse = launcher.store.value.let { c ->
            (c.items.map { it.item } + c.dock).filterIsInstance<WidgetItem>().map { it.appWidgetId }.toSet()
        }
        launcher.widgets.deleteOrphans(inUse)

        // As the Home app, Back never closes the home screen; it only closes drawers, folders and menus.
        // Opened as a preview (not the default Home app), Back with nothing open returns to settings.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!controller.back() && !SystemActions.isDefaultHome(this@HomeActivity)) finish()
            }
        })

        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launcher.store.rejected.collect {
                    android.widget.Toast.makeText(this@HomeActivity, "No room: the home screen is full. Remove something or add space first.", android.widget.Toast.LENGTH_LONG).show()
                }
            }
        }
        setContent {
            val config by launcher.store.state.collectAsStateWithLifecycle()
            NightfallTheme(config.settings) { HomeScreen(controller) }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action == Intent.ACTION_MAIN && intent.hasCategory(Intent.CATEGORY_HOME)) {
            controller.onHomePressed(wasVisible = visible)
        }
    }

    override fun onStart() { super.onStart(); launcher.widgets.startListening() }
    override fun onResume() { super.onResume(); visible = true; controller.agendaVersion++ }
    override fun onPause() { super.onPause(); visible = false; launcher.store.flush() }
    override fun onStop() { super.onStop(); launcher.widgets.stopListening() }

    fun openSettings() = startActivity(Intent(this, SettingsActivity::class.java))

    fun requestCalendar() = calendarPermission.launch(Manifest.permission.READ_CALENDAR)

    // ------------------------------------------------------------------ adding a widget

    /** Step 1: allocate an id and ask Android for permission to bind (dialog if not yet allowed). */
    fun addWidget(info: AppWidgetProviderInfo) {
        controller.widgetPickerOpen = false
        val widgets = launcher.widgets
        val id = widgets.allocateId()
        pending = PendingWidget(id, info, controller.currentPage)
        if (widgets.bindIfAllowed(id, info)) configureOrPlace()
        else @Suppress("DEPRECATION") startActivityForResult(widgets.bindIntent(id, info), REQ_BIND)
    }

    /** Step 2: run the widget's own setup screen if it has one, otherwise place it. */
    private fun configureOrPlace() {
        val p = pending ?: return
        if (launcher.widgets.needsConfigure(p.info)) {
            if (!launcher.widgets.startConfigure(this, p.id, REQ_CONFIGURE)) cancelPending()
        } else place()
    }

    fun reconfigureWidget(appWidgetId: Int) {
        launcher.widgets.startConfigure(this, appWidgetId, REQ_RECONFIGURE)
    }

    /** Step 3: put it on the home screen, sized from the widget's own size hints. */
    private fun place() {
        val p = pending ?: return
        pending = null
        val m = controller.metrics
        val s = launcher.store.value.settings
        val w = (if (p.info.targetCellWidth > 0) p.info.targetCellWidth
            else ceil(p.info.minWidth / m.cellWidthPx).toInt()).coerceIn(1, s.columns)
        val h = (if (p.info.targetCellHeight > 0) p.info.targetCellHeight
            else ceil(p.info.minHeight / m.cellHeightPx).toInt()).coerceIn(1, s.rows)
        if (!controller.placeWidget(p.id, p.info.provider.flattenToString(), w, h, p.page)) {
            launcher.widgets.delete(p.id)
            controller.toast("No room for this widget")
        }
    }

    private fun cancelPending() {
        pending?.let { launcher.widgets.delete(it.id) }
        pending = null
    }

    @Deprecated("Widget binding/configuration still uses the platform result API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            REQ_BIND -> if (resultCode == Activity.RESULT_OK) configureOrPlace() else cancelPending()
            REQ_CONFIGURE -> if (resultCode == Activity.RESULT_OK) place() else cancelPending()
        }
    }

    companion object {
        private const val REQ_BIND = 11
        private const val REQ_CONFIGURE = 12
        private const val REQ_RECONFIGURE = 13
    }
}
