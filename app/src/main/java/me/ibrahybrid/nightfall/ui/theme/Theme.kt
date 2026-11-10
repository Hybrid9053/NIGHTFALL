package me.ibrahybrid.nightfall.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.ibrahybrid.nightfall.R

/** NIGHTFALL design tokens. Pure black, graphite cards, silver/platinum accents. */
object Nf {
    val Black = Color(0xFF000000)
    val Card = Color(0xFF101010)
    val CardHigh = Color(0xFF181818)
    val Hairline = Color(0xFF262626)
    val Silver = Color(0xFFC0C0C0)
    val Platinum = Color(0xFFE5E5E5)
    val White = Color(0xFFFFFFFF)
    val TextSoft = Color(0xFFA6A6A6)
    val TextMuted = Color(0xFF6E6E6E)
    /** Used sparingly, only for destructive actions / errors. */
    val Alert = Color(0xFFE08A84)

    val SilverSheen = Brush.linearGradient(listOf(Color(0xFFF4F4F4), Color(0xFFB8B8B8), Color(0xFF8E8E8E)))
    val CardSheen = Brush.verticalGradient(listOf(Color(0xFF151515), Color(0xFF0E0E0E)))

    val corner = 22.dp
    val cornerSmall = 14.dp
    val pad = 20.dp
}

val Lato = FontFamily(
    Font(R.font.lato_hairline, FontWeight.ExtraLight),
    Font(R.font.lato_thin, FontWeight.Thin),
    Font(R.font.lato_light, FontWeight.Light),
    Font(R.font.lato_regular, FontWeight.Normal),
    Font(R.font.lato_medium, FontWeight.Medium),
    Font(R.font.lato_semibold, FontWeight.SemiBold),
)

private fun s(size: Int, weight: FontWeight, spacing: Double = 0.0, line: Int = (size * 1.35).toInt()) =
    TextStyle(fontFamily = Lato, fontWeight = weight, fontSize = size.sp, letterSpacing = spacing.sp, lineHeight = line.sp)

val NfTypography = Typography(
    displayLarge = s(76, FontWeight.ExtraLight, -1.0, 80),
    displayMedium = s(56, FontWeight.Thin, -0.5, 62),
    displaySmall = s(40, FontWeight.Light, 0.0, 46),
    headlineLarge = s(32, FontWeight.Light),
    headlineMedium = s(26, FontWeight.Light),
    headlineSmall = s(22, FontWeight.Normal),
    titleLarge = s(20, FontWeight.Medium),
    titleMedium = s(16, FontWeight.Medium, 0.15),
    titleSmall = s(14, FontWeight.Medium, 0.1),
    bodyLarge = s(16, FontWeight.Normal, 0.15, 24),
    bodyMedium = s(14, FontWeight.Normal, 0.2, 20),
    bodySmall = s(12, FontWeight.Normal, 0.3, 16),
    labelLarge = s(14, FontWeight.Medium, 0.4),
    labelMedium = s(12, FontWeight.Medium, 1.2),
    labelSmall = s(10, FontWeight.SemiBold, 2.2),
)

private val Scheme = darkColorScheme(
    primary = Nf.Platinum,
    onPrimary = Nf.Black,
    primaryContainer = Nf.CardHigh,
    onPrimaryContainer = Nf.Platinum,
    secondary = Nf.Silver,
    onSecondary = Nf.Black,
    secondaryContainer = Color(0xFF222222),
    onSecondaryContainer = Nf.Platinum,
    tertiary = Nf.Silver,
    background = Nf.Black,
    onBackground = Nf.White,
    surface = Nf.Black,
    onSurface = Nf.White,
    surfaceVariant = Nf.Card,
    onSurfaceVariant = Nf.TextSoft,
    surfaceContainerLowest = Nf.Black,
    surfaceContainerLow = Color(0xFF0B0B0B),
    surfaceContainer = Nf.Card,
    surfaceContainerHigh = Nf.CardHigh,
    surfaceContainerHighest = Color(0xFF202020),
    outline = Color(0xFF3A3A3A),
    outlineVariant = Nf.Hairline,
    error = Nf.Alert,
    onError = Nf.Black,
    inverseSurface = Nf.Platinum,
    inverseOnSurface = Nf.Black,
    scrim = Color(0xCC000000),
)

@Composable
fun NightfallTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = Scheme,
        typography = NfTypography,
        shapes = Shapes(
            extraSmall = RoundedCornerShape(8.dp),
            small = RoundedCornerShape(12.dp),
            medium = RoundedCornerShape(Nf.cornerSmall),
            large = RoundedCornerShape(Nf.corner),
            extraLarge = RoundedCornerShape(28.dp),
        ),
        content = content,
    )
}
