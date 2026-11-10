package me.ibrahybrid.nightfall.widget

import android.content.Context
import android.content.Intent
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.*
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.action.clickable
import androidx.glance.appwidget.*
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.appwidget.lazy.items
import androidx.glance.layout.*
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import me.ibrahybrid.nightfall.MainActivity
import me.ibrahybrid.nightfall.R
import me.ibrahybrid.nightfall.container
import me.ibrahybrid.nightfall.core.briefing.BriefingBuilder
import me.ibrahybrid.nightfall.core.data.TaskEntity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val WBlack = ColorProvider(Color(0xFF000000))
private val WCard = ColorProvider(Color(0xFF101010))
private val WText = ColorProvider(Color(0xFFFFFFFF))
private val WSoft = ColorProvider(Color(0xFFA6A6A6))
private val WSilver = ColorProvider(Color(0xFFC0C0C0))

object WidgetSync {
    fun refresh(context: Context) {
        CoroutineScope(SupervisorJob() + Dispatchers.Default).launch {
            runCatching { BriefingWidget().updateAll(context) }
            runCatching { TasksWidget().updateAll(context) }
        }
    }
}

private fun openApp(context: Context, action: String = Intent.ACTION_MAIN) =
    actionStartActivity(Intent(context, MainActivity::class.java).setAction(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

class BriefingWidget : GlanceAppWidget() {
    override val sizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val c = context.container
        val s = c.settings.current()
        val tasks = runCatching { c.db.tasks().open() }.getOrDefault(emptyList())
        val event = runCatching { c.calendar.upcoming(hours = 24, limit = 1).firstOrNull() }.getOrNull()
        val battery = c.device.battery()
        val now = System.currentTimeMillis()
        val greeting = BriefingBuilder.greeting(now) + if (s.userName.isNotBlank()) ", ${s.userName}" else ""
        val date = SimpleDateFormat("EEEE, d MMMM", Locale.getDefault()).format(Date(now))
        val time = SimpleDateFormat("HH:mm", Locale.getDefault())
        provideContent {
            Column(
                GlanceModifier.fillMaxSize().cornerRadius(24.dp).background(WBlack).padding(16.dp).clickable(openApp(context)),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Image(ImageProvider(R.drawable.nf_logo), null, GlanceModifier.size(16.dp))
                    Spacer(GlanceModifier.width(8.dp))
                    Text("NIGHTFALL", style = TextStyle(color = WSilver, fontSize = 10.sp, fontWeight = FontWeight.Medium))
                    Spacer(GlanceModifier.defaultWeight())
                    Text("${battery.percent}%${if (battery.charging) " ⚡" else ""}", style = TextStyle(color = WSoft, fontSize = 11.sp))
                }
                Spacer(GlanceModifier.height(8.dp))
                Text(greeting, style = TextStyle(color = WText, fontSize = 18.sp))
                Text(date, style = TextStyle(color = WSoft, fontSize = 12.sp))
                Spacer(GlanceModifier.height(8.dp))
                if (event != null) Text("◦ ${if (event.allDay) "Today" else time.format(Date(event.begin))}  ${event.title}", maxLines = 1, style = TextStyle(color = WText, fontSize = 13.sp))
                tasks.take(3).forEach { t -> Text("◦ ${t.title}", maxLines = 1, style = TextStyle(color = if (t.important) WText else WSoft, fontSize = 13.sp)) }
                if (tasks.isEmpty() && event == null) Text("A clear day.", style = TextStyle(color = WSoft, fontSize = 13.sp))
            }
        }
    }
}

class BriefingWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = BriefingWidget() }

private val TaskIdKey = ActionParameters.Key<Long>("task_id")

class CompleteTaskAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        val id = parameters[TaskIdKey] ?: return
        val c = context.container
        c.db.tasks().get(id)?.let { c.repo.toggleTask(it) }
        TasksWidget().update(context, glanceId)
    }
}

class TasksWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val tasks = runCatching { context.container.db.tasks().open() }.getOrDefault(emptyList())
        provideContent { TasksContent(context, tasks) }
    }

    @Composable
    private fun TasksContent(context: Context, tasks: List<TaskEntity>) {
        Column(GlanceModifier.fillMaxSize().cornerRadius(24.dp).background(WBlack).padding(14.dp)) {
            Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("TASKS", style = TextStyle(color = WSilver, fontSize = 10.sp, fontWeight = FontWeight.Medium),
                    modifier = GlanceModifier.defaultWeight().clickable(openApp(context, "me.ibrahybrid.nightfall.OPEN_TASKS")))
                Box(
                    GlanceModifier.size(28.dp).cornerRadius(14.dp).background(WCard).clickable(openApp(context, "me.ibrahybrid.nightfall.NEW_TASK")),
                    contentAlignment = Alignment.Center,
                ) { Text("+", style = TextStyle(color = WText, fontSize = 16.sp)) }
            }
            Spacer(GlanceModifier.height(6.dp))
            if (tasks.isEmpty()) Text("All clear.", style = TextStyle(color = WSoft, fontSize = 13.sp))
            else LazyColumn {
                items(tasks.take(12), itemId = { it.id }) { t ->
                    Row(
                        GlanceModifier.fillMaxWidth().padding(vertical = 5.dp)
                            .clickable(actionRunCallback<CompleteTaskAction>(actionParametersOf(TaskIdKey to t.id))),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("○", style = TextStyle(color = WSilver, fontSize = 14.sp))
                        Spacer(GlanceModifier.width(8.dp))
                        Text(t.title, maxLines = 1, style = TextStyle(color = if (t.important) WText else WSoft, fontSize = 13.sp))
                    }
                }
            }
        }
    }
}

class TasksWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = TasksWidget() }
