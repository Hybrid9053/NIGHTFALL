package me.ibrahybrid.nightfall.launcher.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** An app's launcher activity in one Android user profile (owner, work profile, private space). */
@Serializable
data class AppKey(val pkg: String, val cls: String, val user: Long = 0L) {
    val id: String get() = "$pkg/$cls#$user"
}

/** Anything that can sit on a home page or in the dock. */
@Serializable
sealed interface HomeItem {
    val id: String
}

@Serializable
@SerialName("app")
data class AppItem(override val id: String, val app: AppKey) : HomeItem

@Serializable
@SerialName("folder")
data class FolderItem(override val id: String, val name: String, val apps: List<AppKey>) : HomeItem

/** A widget from another app (weather, calendar, ...) hosted through Android's AppWidgetHost. */
@Serializable
@SerialName("widget")
data class WidgetItem(override val id: String, val appWidgetId: Int, val provider: String) : HomeItem

/** NIGHTFALL's own widgets, drawn by the launcher itself. */
@Serializable
@SerialName("builtin")
data class BuiltInItem(override val id: String, val kind: BuiltIn) : HomeItem

@Serializable
enum class BuiltIn(val title: String, val defaultW: Int, val defaultH: Int) {
    CLOCK("Clock & date", 4, 2),
    DATE("Date", 2, 1),
    BATTERY("Battery", 2, 1),
    AGENDA("Agenda (calendar)", 4, 2),
    FREQUENT("Frequent apps", 4, 1),
}

/** A home item at a grid position. x/y/w/h are in cells. */
@Serializable
data class Placed(val item: HomeItem, val page: Int, val x: Int, val y: Int, val w: Int = 1, val h: Int = 1) {
    val isWidget: Boolean get() = item is WidgetItem || item is BuiltInItem
}

@Serializable enum class IconStyle(val title: String) { ORIGINAL("Original colours"), MONOCHROME("Monochrome"), GRAYSCALE("Grayscale") }
@Serializable enum class IconShape(val title: String) { SYSTEM("System"), CIRCLE("Circle"), SQUIRCLE("Squircle"), ROUNDED("Rounded square") }
@Serializable enum class Accent(val title: String, val argb: Long) {
    SILVER("Silver", 0xFFC0C0C0), WHITE("White", 0xFFFFFFFF), PLATINUM("Platinum", 0xFFE5E4E2), STEEL("Steel", 0xFF8E9AA6)
}
@Serializable enum class BackgroundMode(val title: String) { WALLPAPER("Wallpaper"), DIMMED("Dimmed wallpaper"), BLACK("Pure black") }
@Serializable enum class AnimationLevel(val title: String, val millis: Int) { OFF("Off", 0), SUBTLE("Subtle", 180), STANDARD("Standard", 300) }
@Serializable enum class GestureAction(val title: String) {
    NONE("Nothing"), APP_DRAWER("Open app drawer"), SEARCH("Search apps"), NOTIFICATIONS("Notifications"),
    SETTINGS("Home screen settings"), DEFAULT_PAGE("Go to main page"), ASSISTANT("Open NIGHTFALL assistant"),
}
@Serializable enum class DrawerSort(val title: String) { ALPHABETICAL("A–Z"), MOST_USED("Most used") }
@Serializable enum class ClockFormat(val title: String) { SYSTEM("System"), H12("12-hour"), H24("24-hour") }
@Serializable enum class DockStyle(val title: String) { NONE("None"), GRAPHITE("Graphite"), OUTLINE("Outline") }

@Serializable
data class LauncherSettings(
    // Theme
    val accent: Accent = Accent.SILVER,
    val background: BackgroundMode = BackgroundMode.DIMMED,
    val dimAmount: Float = 0.35f,
    val wallpaperScrolling: Boolean = true,
    // Icons
    val iconStyle: IconStyle = IconStyle.MONOCHROME,
    val iconShape: IconShape = IconShape.SQUIRCLE,
    val iconScale: Float = 1f,
    val homeLabels: Boolean = true,
    // Home layout
    val columns: Int = 4,
    val rows: Int = 6,
    val defaultPage: Int = 0,
    val pageIndicator: Boolean = true,
    val lockLayout: Boolean = false,
    // Dock
    val dockEnabled: Boolean = true,
    val dockSlots: Int = 4,
    val dockStyle: DockStyle = DockStyle.GRAPHITE,
    val dockLabels: Boolean = false,
    // Drawer
    val drawerColumns: Int = 4,
    val drawerLabels: Boolean = true,
    val drawerSort: DrawerSort = DrawerSort.ALPHABETICAL,
    val drawerSuggestions: Boolean = true,
    val drawerOpacity: Float = 0.94f,
    val drawerAutoKeyboard: Boolean = false,
    // Widgets
    val clockFormat: ClockFormat = ClockFormat.SYSTEM,
    val showSeconds: Boolean = false,
    // Motion & gestures
    val animations: AnimationLevel = AnimationLevel.SUBTLE,
    val swipeUp: GestureAction = GestureAction.APP_DRAWER,
    val swipeDown: GestureAction = GestureAction.NOTIFICATIONS,
    val doubleTap: GestureAction = GestureAction.ASSISTANT,
) {
    companion object {
        val COLUMNS = 3..6
        val ROWS = 4..8
        val DOCK_SLOTS = 3..6
        val DRAWER_COLUMNS = 3..6
        const val MAX_PAGES = 7
    }
}

@Serializable
data class LauncherConfig(
    val version: Int = 1,
    val initialized: Boolean = false,
    val settings: LauncherSettings = LauncherSettings(),
    val pageCount: Int = 1,
    val items: List<Placed> = emptyList(),
    /** Fixed-length list (settings.dockSlots); null = empty slot. Holds apps and folders only. */
    val dock: List<HomeItem?> = emptyList(),
    /** AppKey ids hidden from the app drawer. */
    val hidden: Set<String> = emptySet(),
    /** Custom labels for apps, keyed by AppKey id. */
    val renamed: Map<String, String> = emptyMap(),
    /** Decaying launch counts, keyed by AppKey id ("frequent apps"). Stays on the device. */
    val usage: Map<String, Float> = emptyMap(),
)
