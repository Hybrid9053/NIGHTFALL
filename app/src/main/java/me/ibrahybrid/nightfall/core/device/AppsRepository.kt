package me.ibrahybrid.nightfall.core.device

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Process
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.drawable.toBitmap

data class AppEntry(val packageName: String, val label: String, val icon: ImageBitmap?)

class AppsRepository(private val context: Context) {
    private val pm = context.packageManager
    private val iconCache = HashMap<String, ImageBitmap?>()

    fun launchable(): List<AppEntry> {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return pm.queryIntentActivities(intent, 0)
            .map { it.activityInfo.packageName }
            .distinct()
            .filter { it != context.packageName }
            .mapNotNull { entry(it) }
            .sortedBy { it.label.lowercase() }
    }

    fun entry(pkg: String): AppEntry? = runCatching {
        val ai = pm.getApplicationInfo(pkg, 0)
        AppEntry(pkg, pm.getApplicationLabel(ai).toString(), icon(pkg))
    }.getOrNull()

    private fun icon(pkg: String): ImageBitmap? = iconCache.getOrPut(pkg) {
        runCatching { pm.getApplicationIcon(pkg).toBitmap(96, 96, Bitmap.Config.ARGB_8888).asImageBitmap() }.getOrNull()
    }

    fun isInstalled(pkg: String) = runCatching { pm.getPackageInfo(pkg, 0); true }.getOrDefault(false)

    fun launch(pkg: String): Boolean {
        val i = pm.getLaunchIntentForPackage(pkg) ?: return false
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(i); return true
    }

    fun hasUsageAccess(): Boolean {
        val ops = context.getSystemService(AppOpsManager::class.java)
        val mode = ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        return mode == AppOpsManager.MODE_ALLOWED
    }

    /** Most-used apps over the last 7 days. Only works if YOU granted Usage access. */
    fun frequent(limit: Int = 8): List<AppEntry> {
        if (!hasUsageAccess()) return emptyList()
        val usm = context.getSystemService(UsageStatsManager::class.java)
        val end = System.currentTimeMillis()
        val stats = usm.queryAndAggregateUsageStats(end - 7L * 24 * 3600 * 1000, end)
        val launchable = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).let { i ->
            pm.queryIntentActivities(i, 0).map { it.activityInfo.packageName }.toSet()
        }
        return stats.values
            .filter { it.packageName in launchable && it.packageName != context.packageName && it.totalTimeInForeground > 60_000 }
            .sortedByDescending { it.totalTimeInForeground }
            .take(limit)
            .mapNotNull { entry(it.packageName) }
    }

    /** Sensible defaults from what's actually installed, used until you pick your own. */
    fun defaultQuick(): List<String> = listOf(
        "com.whatsapp", "com.android.chrome", "com.anthropic.claude", "com.zoho.mail",
        "com.sec.android.app.camera", "com.samsung.android.dialer", "com.google.android.apps.docs.editors.docs", "com.linkedin.android",
        "com.samsung.android.messaging", "com.sec.android.gallery3d",
    ).filter { isInstalled(it) }.take(8)

    @Suppress("unused")
    fun appSettingsIntent(pkg: String) = Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
        .setData(android.net.Uri.fromParts("package", pkg, null))

    companion object {
        fun usageAccessIntent() = Intent(android.provider.Settings.ACTION_USAGE_ACCESS_SETTINGS)
        @Suppress("unused") val NO_FLAGS = PackageManager.GET_META_DATA
    }
}
