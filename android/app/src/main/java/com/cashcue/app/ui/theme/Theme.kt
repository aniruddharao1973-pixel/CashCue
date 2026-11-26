package com.cashcue.app.ui.theme

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

// CashCue Obsidian & Emerald Fintech Design Tokens
val ObsidianBg = Color(0xFF060910)
val ObsidianSurface = Color(0xFF0E1420)
val ObsidianSurfaceAlt = Color(0xFF151E2E)
val ObsidianBorder = Color(0xFF232F44)

val PorcelainBg = Color(0xFFEEF2F7)
val PureWhite = Color(0xFFFFFFFF)
val LightSurfaceAlt = Color(0xFFF3F6FA)
val LightBorder = Color(0xFFD6DFEB)

val EmeraldPrimary = Color(0xFF10B981)
val EmeraldDark = Color(0xFF059669)
val EmeraldLight = Color(0xFF34D399)
val CyanPulse = Color(0xFF06B6D4)
val RoseDebit = Color(0xFFF43F5E)
val RoseBright = Color(0xFFFB7185)
val AmberWarn = Color(0xFFF59E0B)

// Semantic aliases used across screens & components
val CreditGreen = EmeraldDark
val CreditGreenBright = EmeraldPrimary
val DebitRed = RoseDebit
val DebitRedBright = RoseBright
val PrimaryIndigoBright = EmeraldPrimary
val WarningAmber = AmberWarn

val HeroObsidianGradient = Brush.linearGradient(
    colors = listOf(Color(0xFF0B111A), Color(0xFF0D1F22), Color(0xFF071312))
)

val HeroGradient = HeroObsidianGradient

val CreditHeroGradient = Brush.linearGradient(
    colors = listOf(Color(0xFF064E3B), Color(0xFF059669))
)

val DebitHeroGradient = Brush.linearGradient(
    colors = listOf(Color(0xFF881337), Color(0xFFE11D48))
)

fun bankCardGradient(bankName: String): Brush {
    val lower = bankName.lowercase()
    return when {
        "kotak" in lower -> Brush.linearGradient(listOf(Color(0xFF991B1B), Color(0xFF450A0A), Color(0xFF0F172A)))
        "hdfc" in lower -> Brush.linearGradient(listOf(Color(0xFF1E40AF), Color(0xFF0F172A)))
        "sbi" in lower || "state bank" in lower -> Brush.linearGradient(listOf(Color(0xFF0369A1), Color(0xFF172554)))
        "icici" in lower -> Brush.linearGradient(listOf(Color(0xFF9A3412), Color(0xFF431407), Color(0xFF18181B)))
        "axis" in lower -> Brush.linearGradient(listOf(Color(0xFF881337), Color(0xFF3B0764)))
        else -> Brush.linearGradient(listOf(Color(0xFF065F46), Color(0xFF0F172A)))
    }
}

private val LightColors = lightColorScheme(
    primary = EmeraldDark,
    onPrimary = PureWhite,
    primaryContainer = Color(0xFFD1FAE5),
    onPrimaryContainer = Color(0xFF022C22),
    secondary = CyanPulse,
    onSecondary = PureWhite,
    secondaryContainer = Color(0xFFCFFAFE),
    onSecondaryContainer = Color(0xFF083344),
    background = PorcelainBg,
    surface = PureWhite,
    surfaceVariant = LightSurfaceAlt,
    onBackground = Color(0xFF090F1E),
    onSurface = Color(0xFF090F1E),
    onSurfaceVariant = Color(0xFF526075),
    outlineVariant = LightBorder,
    error = Color(0xFFE11D48),
    errorContainer = Color(0xFFFFE4E6),
    onErrorContainer = Color(0xFF881337)
)

private val DarkColors = darkColorScheme(
    primary = EmeraldPrimary,
    onPrimary = Color(0xFF022C22),
    primaryContainer = Color(0xFF064E3B),
    onPrimaryContainer = Color(0xFFA7F3D0),
    secondary = CyanPulse,
    onSecondary = Color(0xFF042F2E),
    secondaryContainer = Color(0xFF164E63),
    onSecondaryContainer = Color(0xFFCFFAFE),
    background = ObsidianBg,
    surface = ObsidianSurface,
    surfaceVariant = ObsidianSurfaceAlt,
    onBackground = Color(0xFFF4F7FC),
    onSurface = Color(0xFFF4F7FC),
    onSurfaceVariant = Color(0xFF919EB3),
    outlineVariant = ObsidianBorder,
    error = RoseBright,
    errorContainer = Color(0xFF4C0519),
    onErrorContainer = Color(0xFFFDA4AF)
)

@Composable
fun CashCueTheme(
    darkTheme: Boolean = false,
    content: @Composable () -> Unit
) {
    val target = if (darkTheme) DarkColors else LightColors

    @Composable
    fun animColor(value: Color): Color = animateColorAsState(
        targetValue = value,
        animationSpec = tween(durationMillis = 340, easing = FastOutSlowInEasing),
        label = "themeColor"
    ).value

    val animatedScheme = target.copy(
        primary = animColor(target.primary),
        onPrimary = animColor(target.onPrimary),
        primaryContainer = animColor(target.primaryContainer),
        onPrimaryContainer = animColor(target.onPrimaryContainer),
        secondary = animColor(target.secondary),
        onSecondary = animColor(target.onSecondary),
        secondaryContainer = animColor(target.secondaryContainer),
        onSecondaryContainer = animColor(target.onSecondaryContainer),
        background = animColor(target.background),
        surface = animColor(target.surface),
        surfaceVariant = animColor(target.surfaceVariant),
        onBackground = animColor(target.onBackground),
        onSurface = animColor(target.onSurface),
        onSurfaceVariant = animColor(target.onSurfaceVariant),
        outlineVariant = animColor(target.outlineVariant),
        error = animColor(target.error),
        errorContainer = animColor(target.errorContainer),
        onErrorContainer = animColor(target.onErrorContainer)
    )

    MaterialTheme(
        colorScheme = animatedScheme,
        content = content
    )
}
