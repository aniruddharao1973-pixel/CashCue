package com.cashcue.app.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.cashcue.app.data.model.WrappedSummaryDto
import com.cashcue.app.ui.components.AnimatedProgressBar
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.CyanPulse
import com.cashcue.app.ui.theme.EmeraldPrimary
import kotlinx.coroutines.delay

private val SLIDE_BACKGROUNDS = listOf(
    listOf(Color(0xFF061310), Color(0xFF0B2620), Color(0xFF07111A)),
    listOf(Color(0xFF0D1326), Color(0xFF112A36), Color(0xFF08181F)),
    listOf(Color(0xFF1B0D17), Color(0xFF2D1221), Color(0xFF120B18)),
    listOf(Color(0xFF091815), Color(0xFF0F2F25), Color(0xFF07131D)),
    listOf(Color(0xFF070B12), Color(0xFF0B2321), Color(0xFF0C1729))
)

@Composable
fun FinanceWrappedDialog(
    wrapped: WrappedSummaryDto,
    onDismiss: () -> Unit
) {
    var slideIndex by remember { mutableIntStateOf(0) }

    LaunchedEffect(slideIndex) {
        delay(6500)
        slideIndex = if (slideIndex < 4) slideIndex + 1 else 0
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        val colors = SLIDE_BACKGROUNDS[slideIndex]
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Brush.linearGradient(colors))
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(20.dp)
        ) {
            Column(Modifier.fillMaxSize()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    repeat(5) { idx ->
                        val weightColor = if (idx <= slideIndex) EmeraldPrimary else Color.White.copy(alpha = 0.22f)
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(4.dp)
                                .clip(RoundedCornerShape(50))
                                .background(weightColor)
                                .clickable { slideIndex = idx }
                        )
                    }
                }

                Spacer(Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StatusPill(
                        text = "WRAPPED • ${wrapped.monthLabel.uppercase()}",
                        containerColor = EmeraldPrimary.copy(alpha = 0.2f),
                        contentColor = Color(0xFF6EE7B7)
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Filled.Close, contentDescription = "Close", tint = Color.White)
                    }
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    contentAlignment = Alignment.Center
                ) {
                    AnimatedContent(
                        targetState = slideIndex,
                        transitionSpec = {
                            fadeIn(tween(260)) togetherWith fadeOut(tween(180))
                        },
                        label = "wrappedSlide"
                    ) { idx ->
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            when (idx) {
                                0 -> {
                                    Text("THIS MONTH IN NUMBERS", style = MaterialTheme.typography.labelSmall, color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold)
                                    Text(
                                        text = "${wrapped.transactionCount} tracked moves across your ledger.",
                                        style = MaterialTheme.typography.headlineMedium,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = Color.White
                                    )
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                        WrappedStatBox("Money Received", "+${formatInr(wrapped.totalIncome)}", Color(0xFF6EE7B7), Modifier.weight(1f))
                                        WrappedStatBox("Money Spent", "-${formatInr(wrapped.totalExpense)}", Color(0xFFFDA4AF), Modifier.weight(1f))
                                    }
                                    WrappedStatBox(
                                        "Net Monthly Position",
                                        "${formatInr(wrapped.netSavings)} (${wrapped.savingsRate}% savings)",
                                        Color(0xFF38BDF8),
                                        Modifier.fillMaxWidth()
                                    )
                                }
                                1 -> {
                                    Text("WHERE YOUR RUPEES WENT", style = MaterialTheme.typography.labelSmall, color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold)
                                    Text(
                                        text = wrapped.topCategory?.let { "${it.name} led your month." } ?: "No expenses recorded yet.",
                                        style = MaterialTheme.typography.headlineMedium,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = Color.White
                                    )
                                    wrapped.topCategories.forEachIndexed { rank, cat ->
                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(14.dp))
                                                .background(Color.White.copy(alpha = 0.08f))
                                                .padding(12.dp),
                                            verticalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text("#${rank + 1} ${cat.name}", color = Color.White, fontWeight = FontWeight.Bold)
                                                Text("${formatInr(cat.amount)} (${cat.percentage}%)", color = Color.White, fontWeight = FontWeight.Bold)
                                            }
                                            AnimatedProgressBar((cat.percentage / 100f).coerceIn(0f, 1f), EmeraldPrimary, height = 5.dp)
                                        }
                                    }
                                }
                                2 -> {
                                    Text("RHYTHM & MONEY LEAKS", style = MaterialTheme.typography.labelSmall, color = Color(0xFFFDA4AF), fontWeight = FontWeight.Bold)
                                    Text(
                                        text = wrapped.peakDayOfWeek?.let { "${it.day}s were your busiest spend day." } ?: "Autopilot notification tracking.",
                                        style = MaterialTheme.typography.headlineMedium,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = Color.White
                                    )
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                        WrappedStatBox("Auto-Captured", "${wrapped.autoTrackedPct}%", CyanPulse, Modifier.weight(1f))
                                        WrappedStatBox("Avg Size", formatInr(wrapped.avgTransactionAmount), Color.White, Modifier.weight(1f))
                                    }
                                    wrapped.biggestSpend?.let { big ->
                                        WrappedStatBox("Biggest Outflow", "${big.counterparty} • ${formatInr(big.amount)}", Color(0xFFFDA4AF), Modifier.fillMaxWidth())
                                    }
                                    WrappedStatBox("Monthly Money Leaks", "${formatInr(wrapped.moneyLeakMonthly)} / mo", Color(0xFFFCD34D), Modifier.fillMaxWidth())
                                }
                                3 -> {
                                    Column(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Text(wrapped.persona.emoji, fontSize = 64.sp)
                                        Text("YOUR MONEY PERSONA", style = MaterialTheme.typography.labelSmall, color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold)
                                        Text(
                                            text = wrapped.persona.title,
                                            style = MaterialTheme.typography.headlineLarge,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = Color.White,
                                            textAlign = TextAlign.Center
                                        )
                                        Text(
                                            text = wrapped.persona.tagline,
                                            style = MaterialTheme.typography.bodyLarge,
                                            color = Color.White.copy(alpha = 0.85f),
                                            textAlign = TextAlign.Center
                                        )
                                    }
                                }
                                else -> {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Icon(Icons.Filled.AutoAwesome, contentDescription = null, tint = EmeraldPrimary)
                                        Text("MONTHLY RECAP POSTER", style = MaterialTheme.typography.labelMedium, color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold)
                                    }
                                    Card(
                                        shape = RoundedCornerShape(22.dp),
                                        colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.08f)),
                                        border = BorderStroke(1.dp, EmeraldPrimary.copy(alpha = 0.4f)),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                            Text(
                                                "${wrapped.persona.emoji} ${wrapped.persona.title}",
                                                style = MaterialTheme.typography.titleLarge,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = Color.White
                                            )
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text("Inflow", color = Color.White.copy(alpha = 0.72f))
                                                Text(formatInr(wrapped.totalIncome), color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold)
                                            }
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text("Outflow", color = Color.White.copy(alpha = 0.72f))
                                                Text(formatInr(wrapped.totalExpense), color = Color(0xFFFDA4AF), fontWeight = FontWeight.Bold)
                                            }
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text("Top Category", color = Color.White.copy(alpha = 0.72f))
                                                Text(wrapped.topCategory?.name ?: "-", color = Color.White, fontWeight = FontWeight.Bold)
                                            }
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text("Auto-Sync Share", color = Color.White.copy(alpha = 0.72f))
                                                Text("${wrapped.autoTrackedPct}%", color = CyanPulse, fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedButton(
                        onClick = { if (slideIndex > 0) slideIndex-- },
                        enabled = slideIndex > 0,
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.3f)),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                        shape = RoundedCornerShape(14.dp)
                    ) { Text("Previous") }

                    Text("${slideIndex + 1} / 5", color = Color.White.copy(alpha = 0.75f), fontWeight = FontWeight.Bold)

                    Button(
                        onClick = { if (slideIndex < 4) slideIndex++ else onDismiss() },
                        shape = RoundedCornerShape(14.dp)
                    ) { Text(if (slideIndex < 4) "Next" else "Done", fontWeight = FontWeight.Bold) }
                }
            }
        }
    }
}

@Composable
private fun WrappedStatBox(
    label: String,
    value: String,
    valueColor: Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(Color.White.copy(alpha = 0.08f))
            .padding(14.dp)
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.7f))
        Spacer(Modifier.height(4.dp))
        Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = valueColor)
    }
}
