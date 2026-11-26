package com.cashcue.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

val CreditGreen = Color(0xFF059669)
val CreditGreenBright = Color(0xFF10B981)
val CreditSoftLight = Color(0x1F059669)
val DebitRed = Color(0xFFE11D48)
val DebitRedBright = Color(0xFFFB7185)
val DebitSoftLight = Color(0x1FE11D48)
val PrimaryIndigo = Color(0xFF4F46E5)
val PrimaryIndigoBright = Color(0xFF6366F1)
val WarningAmber = Color(0xFFD97706)

val HeroGradient = Brush.linearGradient(
    colors = listOf(Color(0xFF1E1B4B), Color(0xFF312E81), Color(0xFF0F172A))
)

val CreditHeroGradient = Brush.linearGradient(
    colors = listOf(Color(0xFF065F46), Color(0xFF059669))
)

val DebitHeroGradient = Brush.linearGradient(
    colors = listOf(Color(0xFF881337), Color(0xFFE11D48))
)

fun bankCardGradient(bankName: String): Brush {
    val lower = bankName.lowercase()
    return when {
        "kotak" in lower -> Brush.linearGradient(listOf(Color(0xFFB91C1C), Color(0xFF1E293B)))
        "hdfc" in lower -> Brush.linearGradient(listOf(Color(0xFF1D4ED8), Color(0xFF0F172A)))
        "sbi" in lower || "state bank" in lower -> Brush.linearGradient(listOf(Color(0xFF0284C7), Color(0xFF1E3A8A)))
        "icici" in lower -> Brush.linearGradient(listOf(Color(0xFFC2410C), Color(0xFF451A03)))
        "axis" in lower -> Brush.linearGradient(listOf(Color(0xFF9F1239), Color(0xFF3B0764)))
        else -> Brush.linearGradient(listOf(Color(0xFF4338CA), Color(0xFF0F172A)))
    }
}

private val LightColors = lightColorScheme(
    primary = PrimaryIndigo,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFE0E7FF),
    onPrimaryContainer = Color(0xFF1E1B4B),
    background = Color(0xFFF6F8FC),
    surface = Color.White,
    surfaceVariant = Color(0xFFEEF2F6),
    onBackground = Color(0xFF0F172A),
    onSurface = Color(0xFF0F172A),
    onSurfaceVariant = Color(0xFF64748B),
    outlineVariant = Color(0xFFE2E8F0)
)

private val DarkColors = darkColorScheme(
    primary = PrimaryIndigoBright,
    onPrimary = Color.White,
    primaryContainer = Color(0xFF1E1B4B),
    onPrimaryContainer = Color(0xFFE0E7FF),
    background = Color(0xFF070B14),
    surface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFF1E293B),
    onBackground = Color(0xFFF8FAFC),
    onSurface = Color(0xFFF8FAFC),
    onSurfaceVariant = Color(0xFF94A3B8),
    outlineVariant = Color(0xFF283548)
)

@Composable
fun CashCueTheme(
    darkTheme: Boolean = false,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content
    )
}
