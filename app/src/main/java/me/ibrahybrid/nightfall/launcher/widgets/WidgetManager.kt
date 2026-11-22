package me.ibrahybrid.nightfall.launcher.widgets

import android.app.Activity
import android.appwidget.AppWidgetHost
import android.appwidget.AppWidgetHostView
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProviderInfo
import android.content.Context
import android.content.Intent
import android.content.pm.LauncherApps
import android.os.Bundle
import android.util.Log
import android.util.SizeF
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.ViewGroup
import kotlin.math.abs

/**
 * Hosts widgets from other apps (weather, calendar, notes, ...) using Android's AppWidgetHost.
 * Binding a widget always goes through Android's own permission dialog unless the user has
 * already allowed NIGHTFALL to create widgets.
 */
class WidgetManager(context: Context) {

    private val appContext = context.applicationContext
    val manager: AppWidgetManager = AppWidgetManager.getInstance(appContext)
    private val launcherApps = appContext.getSystemService(LauncherApps::class.java)
    private val host = Host(appContext)
    private val views = HashMap<Int, LongPressWidgetView>()

    fun startListening() = runCatching { host.startListening() }.onFailure { Log.w(TAG, "startListening", it) }
    fun stopListening() = runCatching { host.stopListening() }

    fun allocateId(): Int = host.allocateAppWidgetId()

    fun bindIfAllowed(id: Int, info: AppWidgetProviderInfo): Boolean =
        runCatching { manager.bindAppWidgetIdIfAllowed(id, info.profile, info.provider, null) }.getOrDefault(false)

    /** Android's "Allow NIGHTFALL to create widgets?" dialog. */
    fun bindIntent(id: Int, info: AppWidgetProviderInfo): Intent = Intent(AppWidgetManager.ACTION_APPWIDGET_BIND)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_PROVIDER, info.provider)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_PROVIDER_PROFILE, info.profile)

    fun needsConfigure(info: AppWidgetProviderInfo): Boolean {
        if (info.configure == null) return false
        // Widgets may declare the configuration step optional (Android 12+).
        val optional = (info.widgetFeatures and AppWidgetProviderInfo.WIDGET_FEATURE_CONFIGURATION_OPTIONAL) != 0 &&
            (info.widgetFeatures and AppWidgetProviderInfo.WIDGET_FEATURE_RECONFIGURABLE) != 0
        return !optional
    }

    fun isReconfigurable(id: Int): Boolean {
        val info = manager.getAppWidgetInfo(id) ?: return false
        return info.configure != null && (info.widgetFeatures and AppWidgetProviderInfo.WIDGET_FEATURE_RECONFIGURABLE) != 0
    }

    fun startConfigure(activity: Activity, id: Int, requestCode: Int): Boolean = runCatching {
        host.startAppWidgetConfigureActivityForResult(activity, id, 0, requestCode, null); true
    }.getOrElse { Log.w(TAG, "configure failed", it); false }

    fun info(id: Int): AppWidgetProviderInfo? = runCatching { manager.getAppWidgetInfo(id) }.getOrNull()

    fun delete(id: Int) {
        views.remove(id)
        runCatching { host.deleteAppWidgetId(id) }
    }

    /** Frees widget ids that are no longer on any page (e.g. after a crash mid-setup). */
    fun deleteOrphans(inUse: Set<Int>) {
        val ids = runCatching { host.appWidgetIds }.getOrNull() ?: return
        ids.filter { it !in inUse }.forEach { delete(it) }
    }

    /** The view for a widget, reused across recompositions and page scrolls. */
    fun view(id: Int): LongPressWidgetView? {
        views[id]?.let { v -> (v.parent as? ViewGroup)?.removeView(v); return v }
        val info = info(id) ?: return null
        val v = runCatching { host.createView(appContext, id, info) as LongPressWidgetView }.getOrNull() ?: return null
        views[id] = v
        return v
    }

    fun providers(): List<AppWidgetProviderInfo> {
        val profiles = runCatching { launcherApps.profiles }.getOrDefault(emptyList())
        return profiles.flatMap { runCatching { manager.getInstalledProvidersForProfile(it) }.getOrDefault(emptyList()) }
    }

    private class Host(context: Context) : AppWidgetHost(context, HOST_ID) {
        override fun onCreateView(context: Context, appWidgetId: Int, appWidget: AppWidgetProviderInfo?): AppWidgetHostView =
            LongPressWidgetView(context)
    }

    companion object {
        private const val TAG = "NightfallWidgets"
        const val HOST_ID = 0x4E46 // "NF"
    }
}

/**
 * AppWidgetHostView that detects a long press even when the widget's own buttons handle
 * touches (same technique as AOSP Launcher3), so every widget can be moved/resized/removed.
 */
class LongPressWidgetView(context: Context) : AppWidgetHostView(context) {

    var onLongPress: (() -> Unit)? = null
    private var performedLongPress = false
    private var downX = 0f
    private var downY = 0f
    private val slop = ViewConfiguration.get(context).scaledTouchSlop
    private var lastSize: SizeF? = null

    private val longPressRunnable = Runnable {
        if (parent != null && hasWindowFocus()) {
            performedLongPress = true
            performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS)
            onLongPress?.invoke()
            // The next touch event is intercepted, which sends CANCEL to the widget's own views.
        }
    }

    override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
        if (performedLongPress) {
            if (ev.actionMasked == MotionEvent.ACTION_UP || ev.actionMasked == MotionEvent.ACTION_CANCEL) performedLongPress = false
            return true
        }
        when (ev.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downX = ev.x; downY = ev.y
                removeCallbacks(longPressRunnable)
                postDelayed(longPressRunnable, ViewConfiguration.getLongPressTimeout().toLong())
            }
            MotionEvent.ACTION_MOVE -> if (abs(ev.x - downX) > slop || abs(ev.y - downY) > slop) removeCallbacks(longPressRunnable)
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> removeCallbacks(longPressRunnable)
        }
        return false
    }

    override fun onTouchEvent(ev: MotionEvent): Boolean {
        if (performedLongPress) {
            if (ev.actionMasked == MotionEvent.ACTION_UP || ev.actionMasked == MotionEvent.ACTION_CANCEL) performedLongPress = false
            return true
        }
        // Empty widget areas: still detect a long press.
        when (ev.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downX = ev.x; downY = ev.y
                removeCallbacks(longPressRunnable)
                postDelayed(longPressRunnable, ViewConfiguration.getLongPressTimeout().toLong())
                return true
            }
            MotionEvent.ACTION_MOVE -> if (abs(ev.x - downX) > slop || abs(ev.y - downY) > slop) removeCallbacks(longPressRunnable)
            MotionEvent.ACTION_UP -> { removeCallbacks(longPressRunnable); performClick() }
            MotionEvent.ACTION_CANCEL -> removeCallbacks(longPressRunnable)
        }
        return super.onTouchEvent(ev)
    }

    override fun performClick(): Boolean = super.performClick()

    override fun onDetachedFromWindow() {
        removeCallbacks(longPressRunnable)
        super.onDetachedFromWindow()
    }

    /** Tells the widget how big it is (in dp) so it can pick a matching layout. */
    fun reportSize(widthDp: Float, heightDp: Float) {
        val size = SizeF(widthDp, heightDp)
        if (size == lastSize) return
        lastSize = size
        runCatching { updateAppWidgetSize(Bundle(), listOf(size)) }
    }
}
