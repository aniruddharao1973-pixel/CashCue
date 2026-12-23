package com.cashcue.app.ui.components

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Backspace
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.model.BankAccountDto
import com.cashcue.app.data.model.CategoryReportItem
import com.cashcue.app.data.model.TransactionDto
import com.cashcue.app.ui.compactInr
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.shortTime
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.CyanPulse
import com.cashcue.app.ui.theme.DebitRedBright
import com.cashcue.app.ui.theme.EmeraldPrimary
import com.cashcue.app.ui.theme.bankCardGradient

enum class ToastType {
    SUCCESS,
    ERROR,
    INFO
}

data class ToastMessage(
    val id: Long = System.currentTimeMillis(),
    val text: String,
    val type: ToastType = ToastType.INFO
)

data class ChartBarPoint(
    val label: String,
    val income: Double,
    val expense: Double
)

fun parseHexColor(hex: String?, fallback: Color = EmeraldPrimary): Color {
    if (hex.isNullOrBlank()) return fallback
    return try {
        Color(android.graphics.Color.parseColor(hex))
    } catch (_: Exception) {
        fallback
    }
}

@Composable
fun CashCueToastBanner(
    toast: ToastMessage?,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    AnimatedVisibility(
        visible = toast != null,
        enter = slideInVertically(initialOffsetY = { -it }) + fadeIn(tween(220)),
        exit = slideOutVertically(targetOffsetY = { -it }) + fadeOut(tween(180)),
        modifier = modifier
    ) {
        val current = toast ?: return@AnimatedVisibility
        val accent = when (current.type) {
            ToastType.SUCCESS -> CreditGreenBright
            ToastType.ERROR -> DebitRedBright
            ToastType.INFO -> CyanPulse
        }
        val icon = when (current.type) {
            ToastType.SUCCESS -> Icons.Filled.CheckCircle
            ToastType.ERROR -> Icons.Filled.Error
            ToastType.INFO -> Icons.Filled.Info
        }

        Surface(
            shape = RoundedCornerShape(18.dp),
            shadowElevation = 14.dp,
            tonalElevation = 4.dp,
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, accent.copy(alpha = 0.35f)),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp)
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .background(accent.copy(alpha = 0.16f), RoundedCornerShape(10.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(18.dp))
                }
                Text(
                    text = current.text,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.weight(1f)
                )
                IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                    Icon(
                        Icons.Filled.Close,
                        contentDescription = "Dismiss",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

private data class NavTab(
    val route: String,
    val label: String,
    val icon: ImageVector
)

private val NAV_TABS = listOf(
    NavTab("dashboard", "Home", Icons.Filled.Home),
    NavTab("transactions", "Ledger", Icons.Filled.SwapHoriz),
    NavTab("banks", "Banks", Icons.Filled.AccountBalance),
    NavTab("reports", "Reports", Icons.Filled.BarChart),
    NavTab("settings", "Settings", Icons.Filled.Settings)
)

@Composable
fun CashCueFloatingNavBar(
    currentRoute: String?,
    onNavigate: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 14.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            shape = RoundedCornerShape(26.dp),
            shadowElevation = 16.dp,
            tonalElevation = 6.dp,
            color = MaterialTheme.colorScheme.surface.copy(alpha = 0.96f),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 6.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                NAV_TABS.forEach { tab ->
                    val selected = if (tab.route == "transactions") {
                        currentRoute?.startsWith("transactions") == true
                    } else {
                        currentRoute == tab.route
                    }
                    val bg by animateColorAsState(
                        targetValue = if (selected) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f) else Color.Transparent,
                        animationSpec = tween(200),
                        label = "navPillBg"
                    )
                    val fg by animateColorAsState(
                        targetValue = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        animationSpec = tween(200),
                        label = "navPillFg"
                    )

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(20.dp))
                            .background(bg)
                            .clickable { onNavigate(tab.route) }
                            .padding(vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Icon(
                            imageVector = tab.icon,
                            contentDescription = tab.label,
                            tint = fg,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = tab.label,
                            color = fg,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                            maxLines = 1
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun TransactionFeedRow(
    tx: TransactionDto,
    onClick: () -> Unit
) {
    val isCredit = tx.type == "credit"
    val catColor = parseHexColor(tx.categoryColor, MaterialTheme.colorScheme.primary)
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f)),
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier
                .padding(horizontal = 14.dp, vertical = 13.dp)
                .fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            AvatarCircle(
                name = tx.counterparty.ifBlank { tx.bankName },
                isCredit = isCredit,
                accentColor = catColor
            )
            Column(Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = tx.counterparty.ifBlank { tx.bankName },
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (tx.source == "notification") {
                        StatusPill(
                            text = "AUTO",
                            containerColor = CyanPulse.copy(alpha = 0.15f),
                            contentColor = CyanPulse
                        )
                    }
                }
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "${tx.bankName} ${tx.accountNumberMasked} • ${shortTime(tx.transactionDate)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(5.dp))
                StatusPill(
                    text = tx.categoryName,
                    containerColor = catColor.copy(alpha = 0.14f),
                    contentColor = catColor
                )
            }
            Text(
                text = "${if (isCredit) "+" else "-"}${formatInr(tx.amount)}",
                color = if (isCredit) CreditGreenBright else DebitRedBright,
                fontWeight = FontWeight.ExtraBold,
                style = MaterialTheme.typography.titleSmall
            )
        }
    }
}

@Composable
fun CashflowBarCanvas(
    points: List<ChartBarPoint>,
    modifier: Modifier = Modifier
) {
    if (points.isEmpty()) return
    var selectedIdx by remember(points) { mutableIntStateOf(points.lastIndex) }
    var chartMode by remember { mutableStateOf("curve") } // curve | bars
    val safeIdx = selectedIdx.coerceIn(0, points.lastIndex)
    val selectedPoint = points[safeIdx]
    val maxVal = (points.maxOfOrNull { maxOf(it.income, it.expense) } ?: 1.0).coerceAtLeast(1.0)
    val animFactor by animateFloatAsState(
        targetValue = 1f,
        animationSpec = tween(durationMillis = 700, easing = FastOutSlowInEasing),
        label = "barCanvasAnim"
    )
    val gridColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.55f)
    val surfaceColor = MaterialTheme.colorScheme.surface

    Column(modifier = modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f))
                .padding(horizontal = 12.dp, vertical = 9.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = selectedPoint.label,
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold
                )
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "+${compactInr(selectedPoint.income)}",
                        color = CreditGreenBright,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        text = "-${compactInr(selectedPoint.expense)}",
                        color = DebitRedBright,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }

            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(MaterialTheme.colorScheme.surface)
                    .padding(3.dp),
                horizontalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                listOf("curve" to "Curve", "bars" to "Bars").forEach { (k, lbl) ->
                    val active = chartMode == k
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(if (active) MaterialTheme.colorScheme.primary else Color.Transparent)
                            .clickable { chartMode = k }
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = lbl,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = if (active) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(
                modifier = Modifier.height(156.dp).padding(end = 8.dp),
                verticalArrangement = Arrangement.SpaceBetween,
                horizontalAlignment = Alignment.End
            ) {
                Text(compactInr(maxVal), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(compactInr(maxVal / 2.0), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("₹0", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }

            Canvas(
                modifier = Modifier
                    .weight(1f)
                    .height(156.dp)
            ) {
                val dash = PathEffect.dashPathEffect(floatArrayOf(8f, 8f), 0f)
                listOf(0f, 0.5f, 1f).forEach { frac ->
                    val y = size.height * (1f - frac)
                    drawLine(
                        color = gridColor,
                        start = Offset(0f, y),
                        end = Offset(size.width, y),
                        strokeWidth = 1.dp.toPx(),
                        pathEffect = if (frac > 0f) dash else null
                    )
                }

                val count = points.size
                if (chartMode == "bars" || count == 1) {
                    val groupWidth = size.width / count.coerceAtLeast(1)
                    val barWidth = (groupWidth * 0.28f).coerceIn(8f, 24f)
                    val gap = (barWidth * 0.35f).coerceAtLeast(3f)

                    points.forEachIndexed { idx, pt ->
                        val centerX = groupWidth * idx + groupWidth / 2f
                        val inH = ((pt.income / maxVal).toFloat().coerceIn(0f, 1f) * size.height * animFactor)
                            .coerceAtLeast(if (pt.income > 0) 6f else 2f)
                        val outH = ((pt.expense / maxVal).toFloat().coerceIn(0f, 1f) * size.height * animFactor)
                            .coerceAtLeast(if (pt.expense > 0) 6f else 2f)

                        val alpha = if (idx == safeIdx) 1f else 0.72f
                        drawRoundRect(
                            color = CreditGreenBright.copy(alpha = alpha),
                            topLeft = Offset(centerX - barWidth - gap / 2f, size.height - inH),
                            size = Size(barWidth, inH),
                            cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx())
                        )
                        drawRoundRect(
                            color = DebitRedBright.copy(alpha = alpha),
                            topLeft = Offset(centerX + gap / 2f, size.height - outH),
                            size = Size(barWidth, outH),
                            cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx())
                        )
                    }
                } else {
                    val padX = 8.dp.toPx()
                    val usableW = (size.width - padX * 2).coerceAtLeast(1f)
                    val stepX = usableW / (count - 1).coerceAtLeast(1)
                    val padTop = 8.dp.toPx()
                    val usableH = (size.height - padTop - 4.dp.toPx()).coerceAtLeast(1f)

                    fun pointCoords(selector: (ChartBarPoint) -> Double): List<Offset> {
                        return points.mapIndexed { i, pt ->
                            val ratio = (selector(pt) / maxVal).toFloat().coerceIn(0f, 1f) * animFactor
                            Offset(padX + stepX * i, size.height - 4.dp.toPx() - ratio * usableH)
                        }
                    }

                    fun buildSmoothPath(pts: List<Offset>): Path {
                        val p = Path()
                        p.moveTo(pts.first().x, pts.first().y)
                        for (i in 0 until pts.size - 1) {
                            val p0 = pts[i]
                            val p1 = pts[i + 1]
                            val cx = (p0.x + p1.x) / 2f
                            p.cubicTo(cx, p0.y, cx, p1.y, p1.x, p1.y)
                        }
                        return p
                    }

                    val inPts = pointCoords { it.income }
                    val outPts = pointCoords { it.expense }

                    val selectedX = inPts[safeIdx].x
                    drawLine(
                        color = CyanPulse.copy(alpha = 0.35f),
                        start = Offset(selectedX, 0f),
                        end = Offset(selectedX, size.height),
                        strokeWidth = 1.5.dp.toPx()
                    )

                    listOf(inPts to CreditGreenBright, outPts to DebitRedBright).forEach { (pts, col) ->
                        val linePath = buildSmoothPath(pts)
                        val fillPath = Path().apply {
                            addPath(linePath)
                            lineTo(pts.last().x, size.height)
                            lineTo(pts.first().x, size.height)
                            close()
                        }
                        drawPath(
                            path = fillPath,
                            brush = Brush.verticalGradient(
                                colors = listOf(col.copy(alpha = 0.28f), col.copy(alpha = 0.0f)),
                                startY = 0f,
                                endY = size.height
                            )
                        )
                        drawPath(
                            path = linePath,
                            color = col,
                            style = Stroke(width = 2.8.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
                        )
                        pts.forEachIndexed { i, pt ->
                            val isSel = i == safeIdx
                            drawCircle(
                                color = if (isSel) col else surfaceColor,
                                radius = if (isSel) 5.5.dp.toPx() else 3.2.dp.toPx(),
                                center = pt
                            )
                            drawCircle(
                                color = if (isSel) Color.White else col,
                                radius = if (isSel) 5.5.dp.toPx() else 3.2.dp.toPx(),
                                center = pt,
                                style = Stroke(width = 2.dp.toPx())
                            )
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth().padding(start = 36.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            points.forEachIndexed { idx, pt ->
                val active = idx == safeIdx
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(8.dp))
                        .background(
                            if (active) MaterialTheme.colorScheme.primary.copy(alpha = 0.14f)
                            else Color.Transparent
                        )
                        .clickable { selectedIdx = idx }
                        .padding(vertical = 4.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = pt.label,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                        color = if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExportFormatSheet(
    onDismiss: () -> Unit,
    onExportPdf: () -> Unit,
    onExportExcel: () -> Unit,
    onExportCsv: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = "Export CashCue Statement",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.ExtraBold
            )
            Text(
                text = "Choose a format to generate & share",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(4.dp))

            ExportOptionTile(
                title = "PDF Financial Statement",
                subtitle = "Formatted multi-page summary with KPI boxes & table",
                icon = Icons.Filled.Description,
                accent = DebitRedBright,
                onClick = {
                    onDismiss()
                    onExportPdf()
                }
            )
            ExportOptionTile(
                title = "Excel Workbook (.xlsx)",
                subtitle = "Structured columns ready for pivot tables & analysis",
                icon = Icons.Filled.TableChart,
                accent = CreditGreenBright,
                onClick = {
                    onDismiss()
                    onExportExcel()
                }
            )
            ExportOptionTile(
                title = "CSV Spreadsheet (.csv)",
                subtitle = "Lightweight universal ledger export",
                icon = Icons.Filled.Download,
                accent = CyanPulse,
                onClick = {
                    onDismiss()
                    onExportCsv()
                }
            )
        }
    }
}

@Composable
private fun ExportOptionTile(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accent: Color,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(accent.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(22.dp))
            }
            Column(Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyLarge)
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
fun CategoryDonutCanvas(
    items: List<CategoryReportItem>,
    grandTotal: Double,
    modifier: Modifier = Modifier
) {
    val total = items.sumOf { it.totalAmount }.coerceAtLeast(1.0)
    val sweepScale by animateFloatAsState(
        targetValue = 1f,
        animationSpec = tween(durationMillis = 700, easing = FastOutSlowInEasing),
        label = "donutSweep"
    )

    Box(
        modifier = modifier.fillMaxWidth().height(210.dp),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.size(180.dp)) {
            val strokeWidth = 22.dp.toPx()
            val arcSize = Size(size.width - strokeWidth, size.height - strokeWidth)
            val topLeft = Offset(strokeWidth / 2f, strokeWidth / 2f)
            var startAngle = -90f
            items.forEach { cat ->
                val rawSweep = ((cat.totalAmount / total).toFloat() * 360f) * sweepScale
                val sweep = (rawSweep - 4f).coerceAtLeast(2f)
                drawArc(
                    color = parseHexColor(cat.color, EmeraldPrimary),
                    startAngle = startAngle,
                    sweepAngle = sweep,
                    useCenter = false,
                    topLeft = topLeft,
                    size = arcSize,
                    style = Stroke(width = strokeWidth, cap = StrokeCap.Round)
                )
                startAngle += rawSweep
            }
        }

        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = "TOTAL SPEND",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = compactInr(grandTotal),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.ExtraBold
            )
        }
    }
}

@Composable
fun PhysicalBankCard(
    bank: BankAccountDto,
    onDelete: (() -> Unit)? = null
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(bankCardGradient(bank.bankName))
            .padding(18.dp)
    ) {
        Column {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StatusPill(
                        text = bank.accountType.uppercase(),
                        containerColor = Color.White.copy(alpha = 0.16f),
                        contentColor = Color.White
                    )
                    StatusPill(
                        text = if (bank.trackingEnabled) "SYNC ON" else "PAUSED",
                        containerColor = if (bank.trackingEnabled) EmeraldPrimary.copy(alpha = 0.25f) else Color.White.copy(alpha = 0.14f),
                        contentColor = if (bank.trackingEnabled) Color(0xFF6EE7B7) else Color.White.copy(alpha = 0.72f)
                    )
                }

                if (onDelete != null) {
                    IconButton(
                        onClick = onDelete,
                        modifier = Modifier.size(30.dp)
                    ) {
                        Icon(Icons.Filled.Delete, contentDescription = "Delete", tint = Color.White)
                    }
                } else {
                    Icon(
                        Icons.Filled.Wifi,
                        contentDescription = null,
                        tint = Color.White.copy(alpha = 0.7f),
                        modifier = Modifier.size(18.dp).rotate(90f)
                    )
                }
            }

            Spacer(Modifier.height(14.dp))

            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(width = 34.dp, height = 24.dp)
                        .clip(RoundedCornerShape(5.dp))
                        .background(
                            Brush.linearGradient(listOf(Color(0xFFFDE68A), Color(0xFFD97706)))
                        )
                )
                Icon(
                    Icons.Filled.Wifi,
                    contentDescription = null,
                    tint = Color.White.copy(alpha = 0.65f),
                    modifier = Modifier.size(18.dp).rotate(90f)
                )
            }

            Spacer(Modifier.height(12.dp))

            Text(
                text = bank.bankName,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold,
                color = Color.White
            )
            Spacer(Modifier.height(4.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(
                    Icons.Filled.CreditCard,
                    contentDescription = null,
                    tint = Color.White.copy(alpha = 0.85f),
                    modifier = Modifier.size(15.dp)
                )
                Text(
                    text = bank.accountNumberMasked,
                    color = Color.White.copy(alpha = 0.92f),
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
fun ProfileAvatar(
    name: String,
    photoBase64: String,
    size: Dp = 42.dp,
    onClick: (() -> Unit)? = null
) {
    val bitmap = remember(photoBase64) {
        if (photoBase64.isBlank()) null
        else try {
            val encoded = photoBase64.substringAfter("base64,", photoBase64)
            val bytes = Base64.decode(encoded, Base64.DEFAULT)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
        } catch (_: Exception) {
            null
        }
    }

    val words = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    val initials = when {
        words.isEmpty() -> "CC"
        words.size == 1 -> words[0].take(2).uppercase()
        else -> "${words[0].first()}${words[1].first()}".uppercase()
    }

    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(EmeraldPrimary.copy(alpha = 0.16f))
            .border(1.5.dp, EmeraldPrimary.copy(alpha = 0.45f), CircleShape)
            .let { mod -> if (onClick != null) mod.clickable(onClick = onClick) else mod },
        contentAlignment = Alignment.Center
    ) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap,
                contentDescription = name,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        } else {
            Text(
                text = initials,
                color = EmeraldPrimary,
                fontWeight = FontWeight.ExtraBold,
                style = MaterialTheme.typography.labelLarge
            )
        }
    }
}

@Composable
fun PinKeypad(
    pinLength: Int,
    maxDigits: Int = 4,
    onDigit: (String) -> Unit,
    onBackspace: () -> Unit,
    onClear: () -> Unit = {},
    onSubmit: () -> Unit
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            repeat(maxDigits) { idx ->
                val filled = idx < pinLength
                val scale by animateFloatAsState(
                    targetValue = if (filled) 1.22f else 1f,
                    animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
                    label = "pinDot"
                )
                Box(
                    modifier = Modifier
                        .size((14 * scale).dp)
                        .clip(CircleShape)
                        .background(if (filled) MaterialTheme.colorScheme.primary else Color.Transparent)
                        .border(
                            width = 2.dp,
                            color = if (filled) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant,
                            shape = CircleShape
                        )
                )
            }
        }

        Spacer(Modifier.height(22.dp))

        val rows = listOf(
            listOf("1", "2", "3"),
            listOf("4", "5", "6"),
            listOf("7", "8", "9")
        )

        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            rows.forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                    row.forEach { digit ->
                        KeypadCircleButton(
                            onClick = { if (pinLength < maxDigits) onDigit(digit) }
                        ) {
                            Text(
                                text = digit,
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                KeypadCircleButton(onClick = onClear) {
                    Text(
                        text = "CLR",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                KeypadCircleButton(onClick = { if (pinLength < maxDigits) onDigit("0") }) {
                    Text(
                        text = "0",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                }

                if (pinLength == maxDigits) {
                    KeypadCircleButton(
                        containerColor = MaterialTheme.colorScheme.primary,
                        contentColor = MaterialTheme.colorScheme.onPrimary,
                        onClick = onSubmit
                    ) {
                        Icon(
                            Icons.Filled.Check,
                            contentDescription = "Submit PIN",
                            modifier = Modifier.size(24.dp)
                        )
                    }
                } else {
                    KeypadCircleButton(onClick = onBackspace) {
                        Icon(
                            Icons.Filled.Backspace,
                            contentDescription = "Backspace",
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun KeypadCircleButton(
    containerColor: Color = MaterialTheme.colorScheme.surfaceVariant,
    contentColor: Color = MaterialTheme.colorScheme.onSurface,
    onClick: () -> Unit,
    content: @Composable BoxScope.() -> Unit
) {
    Surface(
        shape = CircleShape,
        color = containerColor,
        contentColor = contentColor,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f)),
        modifier = Modifier
            .size(68.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick)
    ) {
        Box(contentAlignment = Alignment.Center, content = content)
    }
}

@Composable
fun AvatarCircle(
    name: String,
    isCredit: Boolean? = null,
    accentColor: Color? = null,
    size: Dp = 44.dp
) {
    val words = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    val initials = when {
        words.isEmpty() -> "CC"
        words.size == 1 -> words[0].take(2).uppercase()
        else -> "${words[0].first()}${words[1].first()}".uppercase()
    }
    val accent = accentColor ?: when (isCredit) {
        true -> CreditGreenBright
        false -> DebitRedBright
        null -> EmeraldPrimary
    }

    Box(
        modifier = Modifier
            .size(size)
            .clip(RoundedCornerShape(13.dp))
            .background(accent.copy(alpha = 0.16f)),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = initials,
            color = accent,
            fontWeight = FontWeight.Bold,
            style = MaterialTheme.typography.labelLarge
        )
    }
}

@Composable
fun StatusPill(
    text: String,
    containerColor: Color,
    contentColor: Color
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(containerColor)
            .padding(horizontal = 9.dp, vertical = 3.dp)
    ) {
        Text(
            text = text,
            color = contentColor,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
fun AnimatedProgressBar(
    fraction: Float,
    color: Color,
    modifier: Modifier = Modifier,
    height: Dp = 8.dp
) {
    val animated by animateFloatAsState(
        targetValue = fraction.coerceIn(0f, 1f),
        animationSpec = tween(durationMillis = 550, easing = FastOutSlowInEasing),
        label = "progressFill"
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(50))
            .background(MaterialTheme.colorScheme.surfaceVariant)
    ) {
        if (animated > 0f) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(animated.coerceAtLeast(0.03f))
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(50))
                    .background(color)
            )
        }
    }
}

@Composable
fun ShimmerPlaceholder(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "shimmer")
    val shift by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1000f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmerShift"
    )
    val base = MaterialTheme.colorScheme.surfaceVariant
    val brush = Brush.linearGradient(
        colors = listOf(base.copy(alpha = 0.6f), base, base.copy(alpha = 0.6f)),
        start = Offset(shift - 300f, 0f),
        end = Offset(shift, 300f)
    )
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(brush)
    )
}

@Composable
fun DashboardSkeleton() {
    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        ShimmerPlaceholder(Modifier.fillMaxWidth().height(190.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ShimmerPlaceholder(Modifier.weight(1f).height(92.dp))
            ShimmerPlaceholder(Modifier.weight(1f).height(92.dp))
        }
        ShimmerPlaceholder(Modifier.fillMaxWidth().height(210.dp))
        ShimmerPlaceholder(Modifier.fillMaxWidth().height(80.dp))
    }
}

@Composable
fun ListSkeleton(count: Int = 5) {
    Column(
        modifier = Modifier.fillMaxSize().padding(vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        repeat(count) {
            ShimmerPlaceholder(Modifier.fillMaxWidth().height(80.dp))
        }
    }
}

@Composable
fun EmptyStateCard(
    icon: ImageVector,
    title: String,
    subtitle: String
) {
    Card(
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .background(MaterialTheme.colorScheme.primaryContainer, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    icon,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(26.dp)
                )
            }
            Spacer(Modifier.height(12.dp))
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(
                subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}
