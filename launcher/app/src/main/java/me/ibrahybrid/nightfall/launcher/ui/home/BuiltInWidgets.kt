package me.ibrahybrid.nightfall.launcher.ui.home

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.text.format.DateFormat
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Alarm
import androidx.compose.material.icons.outlined.Bolt
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLocale
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.min
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import me.ibrahybrid.nightfall.launcher.apps.AppEntry
import me.ibrahybrid.nightfall.launcher.data.BuiltIn
import me.ibrahybrid.nightfall.launcher.data.ClockFormat
import me.ibrahybrid.nightfall.launcher.data.LauncherConfig
import me.ibrahybrid.nightfall.launcher.system.Agenda
import me.ibrahybrid.nightfall.launcher.system.AgendaEvent
import me.ibrahybrid.nightfall.launcher.system.SystemActions
import me.ibrahybrid.nightfall.launcher.ui.theme.LocalAccent
import me.ibrahybrid.nightfall.launcher.ui.theme.NF
import java.util.Calendar
import java.util.Date
import java.util.Locale

private val Shadowed = TextStyle(color = NF.White, shadow = NF.LabelShadow)

/** Current time, ticking on the minute (or second). */
@Composable
fun rememberNow(seconds: Boolean): Long {
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(seconds) {
        while (true) {
            val step = if (seconds) 1000L else 60_000L
            val t = System.currentTimeMillis()
            delay(step - t % step + 5)
            now = System.currentTimeMillis()
        }
    }
    // Jumps: time zone / manual time changes.
    val context = LocalContext.current
    DisposableEffect(Unit) {
        val r = object : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) { now = System.currentTimeMillis() } }
        val f = IntentFilter().apply { addAction(Intent.ACTION_TIME_CHANGED); addAction(Intent.ACTION_TIMEZONE_CHANGED); addAction(Intent.ACTION_TIME_TICK) }
        context.registerReceiver(r, f)
        onDispose { context.unregisterReceiver(r) }
    }
    return now
}

data class BatteryState(val percent: Int, val charging: Boolean)

@Composable
fun rememberBattery(): BatteryState {
    val context = LocalContext.current
    var state by remember { mutableStateOf(BatteryState(-1, false)) }
    DisposableEffect(Unit) {
        val r = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
                val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
                val status = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
                state = BatteryState(
                    if (level >= 0 && scale > 0) level * 100 / scale else -1,
                    status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL,
                )
            }
        }
        context.registerReceiver(r, IntentFilter(Intent.ACTION_BATTERY_CHANGED))?.let { r.onReceive(context, it) }
        onDispose { context.unregisterReceiver(r) }
    }
    return state
}

fun is24h(context: Context, f: ClockFormat) = when (f) {
    ClockFormat.SYSTEM -> DateFormat.is24HourFormat(context)
    ClockFormat.H12 -> false
    ClockFormat.H24 -> true
}

fun formatTime(context: Context, millis: Long, f: ClockFormat, seconds: Boolean = false): String {
    val skeleton = (if (is24h(context, f)) "HHmm" else "hmm") + if (seconds) "ss" else ""
    return DateFormat.format(DateFormat.getBestDateTimePattern(Locale.getDefault(), skeleton), millis).toString()
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun BuiltInWidget(kind: BuiltIn, config: LauncherConfig, apps: Map<String, AppEntry>, c: HomeController, onLongClick: () -> Unit) {
    val haptics = LocalHapticFeedback.current
    val longPress = { haptics.performHapticFeedback(HapticFeedbackType.LongPress); onLongClick() }
    BoxWithConstraints(Modifier.fillMaxSize().padding(6.dp)) {
        when (kind) {
            BuiltIn.CLOCK -> ClockWidget(config, maxWidth, maxHeight, longPress)
            BuiltIn.DATE -> DateWidget(longPress)
            BuiltIn.BATTERY -> BatteryWidget(longPress)
            BuiltIn.AGENDA -> AgendaWidget(c, config, longPress)
            BuiltIn.FREQUENT -> FrequentWidget(c, config, apps, longPress)
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
private fun Modifier.tapAndHold(onTap: () -> Unit, onLong: () -> Unit) =
    combinedClickable(interactionSource = MutableInteractionSource(), indication = null, onClick = onTap, onLongClick = onLong)

@Composable
private fun ClockWidget(config: LauncherConfig, w: Dp, h: Dp, onLong: () -> Unit) {
    val context = LocalContext.current
    val s = config.settings
    val now = rememberNow(s.showSeconds)
    val accent = LocalAccent.current
    val alarm = remember(now / 60_000) { SystemActions.nextAlarm(context) }
    val locale = LocalLocale.current.platformLocale
    val timeSize = (min(h * 0.55f, w / (if (s.showSeconds) 4.6f else 3.0f))).value.coerceIn(28f, 96f)
    Column(
        Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        val h24 = is24h(context, s.clockFormat)
        Row(verticalAlignment = Alignment.Bottom, modifier = Modifier.tapAndHold({ SystemActions.openClock(context) }, onLong)) {
            Text(
                DateFormat.format((if (h24) "HH:mm" else "h:mm") + if (s.showSeconds) ":ss" else "", now).toString(),
                style = Shadowed.copy(fontSize = timeSize.sp, fontWeight = FontWeight.Thin, letterSpacing = (-1).sp),
            )
            if (!h24) Text(
                DateFormat.format("a", now).toString().uppercase(),
                style = Shadowed.copy(fontSize = (timeSize / 5).coerceAtLeast(12f).sp, letterSpacing = 2.sp, color = accent),
                modifier = Modifier.padding(start = 6.dp, bottom = (timeSize / 5).dp),
            )
        }
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.tapAndHold({ SystemActions.openCalendar(context) }, onLong)) {
            Text(
                DateFormat.format(DateFormat.getBestDateTimePattern(locale, "EEEEdMMMM"), now).toString().uppercase(),
                style = Shadowed.copy(fontSize = 12.sp, letterSpacing = 2.sp, color = accent),
            )
            if (alarm != null) {
                Spacer(Modifier.width(10.dp))
                Icon(Icons.Outlined.Alarm, null, tint = accent, modifier = Modifier.size(13.dp))
                Spacer(Modifier.width(3.dp))
                Text(formatTime(context, alarm, s.clockFormat), style = Shadowed.copy(fontSize = 12.sp, color = accent))
            }
        }
    }
}

@Composable
private fun DateWidget(onLong: () -> Unit) {
    val context = LocalContext.current
    val now = rememberNow(false)
    val accent = LocalAccent.current
    Row(
        Modifier.fillMaxSize().tapAndHold({ SystemActions.openCalendar(context) }, onLong),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center,
    ) {
        Text(DateFormat.format("d", now).toString(), style = Shadowed.copy(fontSize = 40.sp, fontWeight = FontWeight.Thin))
        Spacer(Modifier.width(10.dp))
        Column {
            Text(DateFormat.format("EEEE", now).toString().uppercase(), style = Shadowed.copy(fontSize = 11.sp, letterSpacing = 2.sp, color = accent))
            Text(DateFormat.format("MMMM yyyy", now).toString(), style = Shadowed.copy(fontSize = 13.sp))
        }
    }
}

@Composable
private fun BatteryWidget(onLong: () -> Unit) {
    val context = LocalContext.current
    val b = rememberBattery()
    val accent = LocalAccent.current
    Column(
        Modifier.fillMaxSize().tapAndHold({ SystemActions.openBatterySettings(context) }, onLong).padding(horizontal = 8.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(if (b.percent >= 0) "${b.percent}%" else "–", style = Shadowed.copy(fontSize = 28.sp, fontWeight = FontWeight.Thin))
            Spacer(Modifier.width(6.dp))
            if (b.charging) Icon(Icons.Outlined.Bolt, "Charging", tint = accent, modifier = Modifier.size(18.dp))
            Spacer(Modifier.weight(1f))
            Text(if (b.charging) "CHARGING" else "BATTERY", style = Shadowed.copy(fontSize = 10.sp, letterSpacing = 2.sp, color = accent))
        }
        Spacer(Modifier.height(6.dp))
        Box(Modifier.fillMaxWidth().height(3.dp).background(NF.Graphite2, RoundedCornerShape(2.dp))) {
            Box(Modifier.fillMaxWidth((b.percent.coerceAtLeast(0)) / 100f).fillMaxHeight().background(accent, RoundedCornerShape(2.dp)))
        }
    }
}

@Composable
private fun AgendaWidget(c: HomeController, config: LauncherConfig, onLong: () -> Unit) {
    val context = LocalContext.current
    val accent = LocalAccent.current
    val now = rememberNow(false)
    val granted = remember(c.agendaVersion) { Agenda.hasPermission(context) }
    val events: List<AgendaEvent> by produceState(emptyList(), granted, c.agendaVersion, now / (5 * 60_000)) {
        value = if (granted) withContext(Dispatchers.IO) { Agenda.upcoming(context) } else emptyList()
    }
    Column(
        Modifier.fillMaxSize().background(NF.Graphite.copy(alpha = 0.55f), RoundedCornerShape(20.dp))
            .tapAndHold({ if (granted) SystemActions.openCalendar(context) else c.activity.requestCalendar() }, onLong)
            .padding(horizontal = 14.dp, vertical = 10.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Outlined.CalendarMonth, null, tint = accent, modifier = Modifier.size(14.dp))
            Spacer(Modifier.width(6.dp))
            Text("UPCOMING", style = Shadowed.copy(fontSize = 10.sp, letterSpacing = 2.sp, color = accent))
        }
        Spacer(Modifier.height(6.dp))
        when {
            !granted -> Text("Tap to show your calendar here.\nNIGHTFALL only reads events; nothing leaves the phone.", style = Shadowed.copy(fontSize = 13.sp, color = NF.TextDim))
            events.isEmpty() -> Text("Nothing in the next 7 days", style = Shadowed.copy(fontSize = 13.sp, color = NF.TextDim))
            else -> BoxWithConstraints(Modifier.fillMaxSize()) {
                val fit = (maxHeight.value / 22).toInt().coerceAtLeast(1)
                Column {
                    events.take(fit).forEach { e ->
                        Row(
                            Modifier.fillMaxWidth().height(22.dp).clickable { SystemActions.openEvent(context, e.eventId, e.begin, e.end) },
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                eventWhen(context, e, config.settings.clockFormat),
                                style = Shadowed.copy(fontSize = 12.sp, color = NF.TextDim), modifier = Modifier.width(78.dp), maxLines = 1,
                            )
                            Text(e.title, style = Shadowed.copy(fontSize = 13.sp), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }
    }
}

private fun eventWhen(context: Context, e: AgendaEvent, f: ClockFormat): String {
    val today = Calendar.getInstance()
    val day = Calendar.getInstance().apply { timeInMillis = if (e.allDay) e.begin - java.util.TimeZone.getDefault().getOffset(e.begin) else e.begin }
    val sameDay = today.get(Calendar.YEAR) == day.get(Calendar.YEAR) && today.get(Calendar.DAY_OF_YEAR) == day.get(Calendar.DAY_OF_YEAR)
    val dayLabel = if (sameDay) "" else DateFormat.format("EEE ", Date(day.timeInMillis)).toString()
    return dayLabel + if (e.allDay) "all day" else formatTime(context, e.begin, f)
}

@Composable
private fun FrequentWidget(c: HomeController, config: LauncherConfig, apps: Map<String, AppEntry>, onLong: () -> Unit) {
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val count = (maxWidth / 72.dp).toInt().coerceIn(1, 8)
        val top = config.usage.entries.sortedByDescending { it.value }.mapNotNull { apps[it.key] }.take(count)
        if (top.isEmpty()) {
            Box(Modifier.fillMaxSize().tapAndHold({}, onLong), contentAlignment = Alignment.Center) {
                Text("Apps you open often will appear here", style = Shadowed.copy(fontSize = 12.sp, color = NF.TextDim))
            }
        } else Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
            top.forEach { e ->
                AppTile(
                    e, label = null, modifier = Modifier.weight(1f),
                    onClick = { v, r -> c.launch(e.key, v, r) },
                    onLongClick = onLong,
                )
            }
        }
    }
}
