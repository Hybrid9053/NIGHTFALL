package me.ibrahybrid.nightfall.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.ibrahybrid.nightfall.R
import me.ibrahybrid.nightfall.ui.theme.Lato
import me.ibrahybrid.nightfall.ui.theme.Nf

@Composable
fun NfCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    padding: Dp = 18.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    val shape = RoundedCornerShape(Nf.corner)
    Column(
        modifier
            .clip(shape)
            .background(Nf.CardSheen)
            .border(BorderStroke(0.6.dp, Nf.Hairline), shape)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(padding),
        content = content,
    )
}

/** Small uppercase, letter-spaced section label. */
@Composable
fun SectionLabel(text: String, modifier: Modifier = Modifier, trailing: (@Composable () -> Unit)? = null) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(text.uppercase(), style = MaterialTheme.typography.labelSmall, color = Nf.TextMuted, modifier = Modifier.weight(1f))
        trailing?.invoke()
    }
}

@Composable
fun NightfallWordmark(modifier: Modifier = Modifier, size: Dp = 22.dp) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        Image(painterResource(R.drawable.nf_logo), contentDescription = null, modifier = Modifier.size(size))
        Spacer(Modifier.width(10.dp))
        Text(
            "NIGHTFALL",
            fontFamily = Lato, fontWeight = FontWeight.Light, fontSize = 15.sp, letterSpacing = 6.sp,
            color = Nf.Platinum,
        )
    }
}

@Composable
fun IconBubble(icon: ImageVector, modifier: Modifier = Modifier, size: Dp = 36.dp, tint: Color = Nf.Platinum) {
    Box(
        modifier.size(size).clip(CircleShape).background(Nf.CardHigh).border(0.6.dp, Nf.Hairline, CircleShape),
        contentAlignment = Alignment.Center,
    ) { Icon(icon, null, tint = tint, modifier = Modifier.size(size * 0.5f)) }
}

@Composable
fun NfListRow(
    title: String,
    subtitle: String? = null,
    leading: (@Composable () -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null,
    onClick: (() -> Unit)? = null,
    titleColor: Color = Nf.White,
) {
    Row(
        Modifier.fillMaxWidth()
            .clip(RoundedCornerShape(Nf.cornerSmall))
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(vertical = 10.dp, horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leading != null) { leading(); Spacer(Modifier.width(14.dp)) }
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge, color = titleColor, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (!subtitle.isNullOrBlank()) Text(subtitle, style = MaterialTheme.typography.bodySmall, color = Nf.TextSoft, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
        if (trailing != null) { Spacer(Modifier.width(8.dp)); trailing() }
    }
}

@Composable
fun SilverButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, icon: ImageVector? = null) {
    Button(
        onClick = onClick, enabled = enabled, modifier = modifier,
        colors = ButtonDefaults.buttonColors(containerColor = Nf.Platinum, contentColor = Nf.Black, disabledContainerColor = Nf.CardHigh),
        shape = RoundedCornerShape(50),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
    ) {
        if (icon != null) { Icon(icon, null, Modifier.size(18.dp)); Spacer(Modifier.width(8.dp)) }
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun GhostButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, color: Color = Nf.Platinum) {
    OutlinedButton(
        onClick = onClick, modifier = modifier,
        border = BorderStroke(0.8.dp, Nf.Hairline),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = color),
        shape = RoundedCornerShape(50),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
    ) {
        if (icon != null) { Icon(icon, null, Modifier.size(16.dp)); Spacer(Modifier.width(6.dp)) }
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun NfChip(text: String, selected: Boolean = false, onClick: () -> Unit, icon: ImageVector? = null) {
    val shape = RoundedCornerShape(50)
    Row(
        Modifier.clip(shape)
            .background(if (selected) Nf.Platinum else Nf.Card)
            .border(0.6.dp, if (selected) Nf.Platinum else Nf.Hairline, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) { Icon(icon, null, Modifier.size(14.dp), tint = if (selected) Nf.Black else Nf.Silver); Spacer(Modifier.width(6.dp)) }
        Text(text, style = MaterialTheme.typography.labelLarge, color = if (selected) Nf.Black else Nf.Platinum)
    }
}

/** Thin silver progress meter used for battery / storage / RAM. */
@Composable
fun Meter(fraction: Float, modifier: Modifier = Modifier, warn: Boolean = false) {
    Box(modifier.height(4.dp).fillMaxWidth().clip(RoundedCornerShape(50)).background(Nf.Hairline)) {
        Box(
            Modifier.fillMaxHeight().fillMaxWidth(fraction.coerceIn(0f, 1f)).clip(RoundedCornerShape(50))
                .background(if (warn) androidx.compose.ui.graphics.SolidColor(Nf.Alert) else Nf.SilverSheen)
        )
    }
}

@Composable
fun EmptyHint(text: String, modifier: Modifier = Modifier) {
    Text(text, style = MaterialTheme.typography.bodyMedium, color = Nf.TextMuted, modifier = modifier.padding(vertical = 6.dp))
}

@Composable
fun nfTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = Nf.Silver,
    unfocusedBorderColor = Nf.Hairline,
    cursorColor = Nf.Platinum,
    focusedContainerColor = Nf.Card,
    unfocusedContainerColor = Nf.Card,
    focusedLabelColor = Nf.Silver,
    unfocusedLabelColor = Nf.TextMuted,
)

@Composable
fun nfSwitchColors() = SwitchDefaults.colors(
    checkedThumbColor = Nf.Black,
    checkedTrackColor = Nf.Platinum,
    uncheckedThumbColor = Nf.TextMuted,
    uncheckedTrackColor = Nf.Card,
    uncheckedBorderColor = Nf.Hairline,
)
