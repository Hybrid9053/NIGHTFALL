package me.ibrahybrid.nightfall.launcher.ui.home

import android.graphics.Rect
import android.view.View
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material3.Icon
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import me.ibrahybrid.nightfall.launcher.apps.AppEntry
import me.ibrahybrid.nightfall.launcher.apps.IconSpec
import me.ibrahybrid.nightfall.launcher.launcher
import me.ibrahybrid.nightfall.launcher.ui.theme.LocalMotion
import me.ibrahybrid.nightfall.launcher.ui.theme.NF

/** Icon look + pixel size for the current settings; provided once at the root. */
val LocalIconSpec = staticCompositionLocalOf<IconSpec?> { null }
val LocalIconSize = staticCompositionLocalOf { 54.dp }

val LabelStyle = TextStyle(fontSize = 12.sp, color = NF.White, shadow = NF.LabelShadow, textAlign = TextAlign.Center)

@Composable
fun AppIconImage(entry: AppEntry, size: Dp, modifier: Modifier = Modifier) {
    val spec = LocalIconSpec.current ?: return
    val icons = LocalContext.current.launcher.icons
    val bitmap: ImageBitmap? by produceState(icons.cached(entry.key.id, spec), entry, spec) {
        if (value == null) value = withContext(Dispatchers.Default) { icons.appIcon(entry, spec) }
    }
    val b = bitmap
    if (b != null) Image(b, contentDescription = null, modifier = modifier.size(size))
    else Box(modifier.size(size).background(NF.Graphite, RoundedCornerShape(size * 0.3f)))
}

/** Press feedback shared by all tiles: a subtle scale-down, honouring the animation setting. */
@Composable
fun pressScale(source: MutableInteractionSource): Float {
    val pressed by source.collectIsPressedAsState()
    val motion = LocalMotion.current
    val s by animateFloatAsState(if (pressed && motion.enabled) 0.92f else 1f, motion.spec(), label = "press")
    return s
}

/**
 * An app icon with optional label. [onClick] receives the window bounds of the icon so the
 * app can open with a reveal animation from it.
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun AppTile(
    entry: AppEntry,
    label: String?,
    modifier: Modifier = Modifier,
    iconSize: Dp = LocalIconSize.current,
    dimmed: Boolean = false,
    onClick: (View, Rect?) -> Unit,
    onLongClick: () -> Unit,
) {
    val view = LocalView.current
    val haptics = LocalHapticFeedback.current
    var bounds by remember { mutableStateOf<Rect?>(null) }
    val source = remember { MutableInteractionSource() }
    Column(
        modifier
            .combinedClickable(
                interactionSource = source, indication = null,
                onClick = { onClick(view, bounds) },
                onLongClick = { haptics.performHapticFeedback(HapticFeedbackType.LongPress); onLongClick() },
                onClickLabel = entry.label,
            )
            .scale(pressScale(source))
            .padding(2.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        AppIconImage(
            entry, iconSize,
            Modifier
                .onGloballyPositioned { c -> c.boundsInWindow().let { r -> bounds = Rect(r.left.toInt(), r.top.toInt(), r.right.toInt(), r.bottom.toInt()) } }
                .then(if (dimmed) Modifier.scale(0.9f) else Modifier),
        )
        if (label != null) {
            Spacer(Modifier.height(5.dp))
            Text(label, style = LabelStyle, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.fillMaxWidth())
        }
    }
}

/** Folder: graphite tile showing up to four of its apps. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun FolderTile(
    name: String?,
    apps: List<AppEntry>,
    modifier: Modifier = Modifier,
    iconSize: Dp = LocalIconSize.current,
    onClick: () -> Unit,
    onLongClick: () -> Unit,
) {
    val haptics = LocalHapticFeedback.current
    val source = remember { MutableInteractionSource() }
    Column(
        modifier
            .combinedClickable(
                interactionSource = source, indication = null, onClick = onClick,
                onLongClick = { haptics.performHapticFeedback(HapticFeedbackType.LongPress); onLongClick() },
            )
            .scale(pressScale(source))
            .padding(2.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(
            Modifier.size(iconSize).background(NF.Graphite.copy(alpha = 0.88f), RoundedCornerShape(iconSize * 0.3f)).padding(iconSize * 0.09f),
        ) {
            val mini = (iconSize * 0.82f - 2.dp) / 2
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                apps.take(4).chunked(2).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        row.forEach { AppIconImage(it, mini) }
                    }
                }
            }
        }
        if (name != null) {
            Spacer(Modifier.height(5.dp))
            Text(name, style = LabelStyle, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
fun MenuEntry(text: String, icon: ImageVector, danger: Boolean = false, onClick: () -> Unit) {
    DropdownMenuItem(
        text = { Text(text, color = if (danger) NF.Danger else NF.White) },
        leadingIcon = { Icon(icon, null, tint = if (danger) NF.Danger else NF.Silver, modifier = Modifier.size(20.dp)) },
        onClick = onClick,
    )
}
