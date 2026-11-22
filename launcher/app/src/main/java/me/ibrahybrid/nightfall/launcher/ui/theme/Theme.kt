package me.ibrahybrid.nightfall.launcher.ui.theme

import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import me.ibrahybrid.nightfall.launcher.data.AnimationLevel
import me.ibrahybrid.nightfall.launcher.data.LauncherSettings

object NF {
    val Black = Color(0xFF000000)
    val Graphite = Color(0xFF1C1C1E)
    val Graphite2 = Color(0xFF2C2C2E)
    val Outline = Color(0xFF3A3A3C)
    val Silver = Color(0xFFC0C0C0)
    val White = Color(0xFFFFFFFF)
    val TextDim = Color(0xFF8E8E93)
    val Danger = Color(0xFFE5A5A5) // muted, still readable on black

    /** Keeps white labels readable on any wallpaper. */
    val LabelShadow = Shadow(color = Color(0xCC000000), blurRadius = 6f)
}

data class Motion(val millis: Int) {
    fun <T> spec(): FiniteAnimationSpec<T> = if (millis == 0) snap() else tween(millis, easing = FastOutSlowInEasing)
    val enabled get() = millis > 0
}

val LocalAccent = staticCompositionLocalOf { NF.Silver }
val LocalMotion = staticCompositionLocalOf { Motion(AnimationLevel.SUBTLE.millis) }

@Composable
fun NightfallTheme(settings: LauncherSettings, content: @Composable () -> Unit) {
    val accent = Color(settings.accent.argb)
    val scheme = darkColorScheme(
        primary = accent,
        onPrimary = NF.Black,
        secondary = accent,
        onSecondary = NF.Black,
        background = NF.Black,
        onBackground = NF.White,
        surface = NF.Graphite,
        onSurface = NF.White,
        surfaceVariant = NF.Graphite2,
        onSurfaceVariant = NF.TextDim,
        surfaceContainer = NF.Graphite,
        surfaceContainerHigh = NF.Graphite2,
        surfaceContainerHighest = NF.Graphite2,
        surfaceContainerLow = NF.Graphite,
        outline = NF.Outline,
        outlineVariant = NF.Outline,
        secondaryContainer = NF.Graphite2,
        onSecondaryContainer = NF.White,
        primaryContainer = NF.Graphite2,
        onPrimaryContainer = NF.White,
        error = NF.Danger,
    )
    val type = Typography(
        displayLarge = TextStyle(fontWeight = FontWeight.Thin, fontSize = 64.sp, letterSpacing = (-1).sp),
        titleLarge = TextStyle(fontWeight = FontWeight.Light, fontSize = 22.sp),
        titleMedium = TextStyle(fontWeight = FontWeight.Normal, fontSize = 16.sp, letterSpacing = 0.2.sp),
        bodyMedium = TextStyle(fontWeight = FontWeight.Normal, fontSize = 14.sp),
        labelSmall = TextStyle(fontWeight = FontWeight.Medium, fontSize = 11.sp, letterSpacing = 1.2.sp),
    )
    CompositionLocalProvider(LocalAccent provides accent, LocalMotion provides Motion(settings.animations.millis)) {
        MaterialTheme(colorScheme = scheme, typography = type, content = content)
    }
}
