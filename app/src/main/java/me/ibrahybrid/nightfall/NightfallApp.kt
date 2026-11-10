package me.ibrahybrid.nightfall

import android.app.Application
import android.content.Context
import me.ibrahybrid.nightfall.core.ai.ClaudeService
import me.ibrahybrid.nightfall.core.automation.AutomationEngine
import me.ibrahybrid.nightfall.core.calendar.CalendarSource
import me.ibrahybrid.nightfall.core.data.NightfallDatabase
import me.ibrahybrid.nightfall.core.data.NightfallRepository
import me.ibrahybrid.nightfall.core.data.SettingsRepository
import me.ibrahybrid.nightfall.core.device.AppsRepository
import me.ibrahybrid.nightfall.core.device.DeviceMonitor
import me.ibrahybrid.nightfall.core.reminders.Notifications
import me.ibrahybrid.nightfall.core.reminders.ReminderScheduler
import me.ibrahybrid.nightfall.core.security.Vault
import me.ibrahybrid.nightfall.core.weather.WeatherService

class NightfallApp : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        Notifications.createChannels(this)
    }
}

/** Manual dependency container. Everything is lazy so nothing runs until it's needed. */
class AppContainer(private val app: Context) {
    val vault by lazy { Vault(app) }
    val db by lazy { NightfallDatabase.create(app, vault) }
    val settings by lazy { SettingsRepository(app) }
    val device by lazy { DeviceMonitor(app) }
    val apps by lazy { AppsRepository(app) }
    val calendar by lazy { CalendarSource(app) }
    val weather by lazy { WeatherService() }
    val claude by lazy { ClaudeService(vault) }
    val reminders by lazy { ReminderScheduler(app) }
    val repo by lazy { NightfallRepository(app, db, reminders) }
    val automation by lazy { AutomationEngine(app) }
}

val Context.container: AppContainer get() = (applicationContext as NightfallApp).container
