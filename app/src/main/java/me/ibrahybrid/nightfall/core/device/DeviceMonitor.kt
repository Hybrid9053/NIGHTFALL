package me.ibrahybrid.nightfall.core.device

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Environment
import android.os.StatFs
import android.os.UserManager

data class BatteryInfo(
    val percent: Int,
    val charging: Boolean,
    val temperatureC: Float,
    val health: String,
    val currentMa: Int?,
)

data class StorageInfo(val totalBytes: Long, val freeBytes: Long) {
    val usedFraction: Float get() = if (totalBytes == 0L) 0f else 1f - freeBytes.toFloat() / totalBytes
}

data class MemoryInfo(val totalBytes: Long, val availBytes: Long, val low: Boolean) {
    val usedFraction: Float get() = if (totalBytes == 0L) 0f else 1f - availBytes.toFloat() / totalBytes
}

data class DeviceSnapshot(val battery: BatteryInfo, val storage: StorageInfo, val memory: MemoryInfo, val profiles: Int)

data class Tip(val title: String, val detail: String, val settingsAction: String? = null, val actionLabel: String? = null)

/** Read-only device status. Nothing here changes any setting. */
class DeviceMonitor(private val context: Context) {

    fun battery(): BatteryInfo {
        val i: Intent? = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = i?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = i?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val status = i?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val temp = (i?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0) / 10f
        val health = when (i?.getIntExtra(BatteryManager.EXTRA_HEALTH, 0)) {
            BatteryManager.BATTERY_HEALTH_GOOD -> "Good"
            BatteryManager.BATTERY_HEALTH_OVERHEAT -> "Overheating"
            BatteryManager.BATTERY_HEALTH_DEAD -> "Dead"
            BatteryManager.BATTERY_HEALTH_COLD -> "Cold"
            BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "Over voltage"
            else -> "Unknown"
        }
        val bm = context.getSystemService(BatteryManager::class.java)
        val currentUa = bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW)
        val currentMa = currentUa?.takeIf { it != Int.MIN_VALUE && it != 0 }?.let { if (kotlin.math.abs(it) > 20_000) it / 1000 else it }
        return BatteryInfo(
            percent = if (level >= 0) level * 100 / scale else 0,
            charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL,
            temperatureC = temp, health = health, currentMa = currentMa,
        )
    }

    fun storage(): StorageInfo {
        val s = StatFs(Environment.getDataDirectory().path)
        return StorageInfo(s.totalBytes, s.availableBytes)
    }

    fun memory(): MemoryInfo {
        val am = context.getSystemService(ActivityManager::class.java)
        val mi = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        return MemoryInfo(mi.totalMem, mi.availMem, mi.lowMemory)
    }

    /** Number of profiles on this phone visible to us (personal + work, etc.). */
    fun profileCount(): Int = runCatching { context.getSystemService(UserManager::class.java).userProfiles.size }.getOrDefault(1)

    fun snapshot() = DeviceSnapshot(battery(), storage(), memory(), profileCount())

    /** Safe, explanatory suggestions. Each one at most opens a system settings page for YOU to decide. */
    fun tips(s: DeviceSnapshot = snapshot()): List<Tip> = buildList {
        val b = s.battery
        if (!b.charging && b.percent <= 20) add(Tip("Battery is low (${b.percent}%)",
            "Turn on Power saving from the quick panel, or lower screen brightness.",
            "android.intent.action.POWER_USAGE_SUMMARY", "Battery settings"))
        if (b.temperatureC >= 40f) add(Tip("Phone is warm (${"%.0f".format(b.temperatureC)}°C)",
            "Heat ages the battery faster than anything else. Close heavy apps (games, torrent clients) and avoid charging while gaming.",
            "android.intent.action.POWER_USAGE_SUMMARY", "See battery usage"))
        add(Tip("Protect battery while charging overnight",
            "One UI can stop charging at 80%. Settings › Battery › Charging settings › Protect battery. Recommended if you charge overnight.",
            "android.intent.action.POWER_USAGE_SUMMARY", "Open battery settings"))
        if (s.profiles > 1) add(Tip("Pause your Work profile after hours",
            "Your work profile keeps its own copy of Google services and keyboard running. Pausing it from the quick panel frees memory and battery; resume any time.",
            null, null))
        val freePct = 100 - (s.storage.usedFraction * 100).toInt()
        if (freePct < 15) add(Tip("Storage is getting full ($freePct% free)",
            "Review large files and unused apps in Storage settings.",
            "android.settings.INTERNAL_STORAGE_SETTINGS", "Storage settings"))
        if (s.memory.low || s.memory.usedFraction > 0.85f) add(Tip("Memory is under pressure",
            "Close apps you aren't using from Recents. Avoid keeping many browser tabs open.",
            null, null))
    }
}

fun Long.asGb(): String = "%.1f GB".format(this / 1_000_000_000.0)
