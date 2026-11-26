package com.cashcue.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.LiveSyncBus
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.CategoryReportResponse
import com.cashcue.app.data.model.DailyReportResponse
import com.cashcue.app.data.model.InsightsResponse
import com.cashcue.app.data.model.MonthlyReportResponse
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.components.AnimatedProgressBar
import com.cashcue.app.ui.components.CashflowBarCanvas
import com.cashcue.app.ui.components.CategoryDonutCanvas
import com.cashcue.app.ui.components.ChartBarPoint
import com.cashcue.app.ui.components.EmptyStateCard
import com.cashcue.app.ui.components.ExportFormatSheet
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.components.parseHexColor
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.saveAndShareExportFile
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.DebitRedBright
import com.cashcue.app.ui.theme.WarningAmber
import kotlinx.coroutines.launch

@Composable
fun ReportsScreen(
    sessionManager: SessionManager,
    onShowToast: (String, ToastType) -> Unit = { _, _ -> }
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var tab by remember { mutableStateOf("daily") }
    var daily by remember { mutableStateOf<DailyReportResponse?>(null) }
    var monthly by remember { mutableStateOf<MonthlyReportResponse?>(null) }
    var categoryReport by remember { mutableStateOf<CategoryReportResponse?>(null) }
    var insights by remember { mutableStateOf<InsightsResponse?>(null) }
    var loading by remember { mutableStateOf(true) }
    var showExportSheet by remember { mutableStateOf(false) }
    var showWrapped by remember { mutableStateOf(false) }

    fun load(silent: Boolean = false) {
        scope.launch {
            if (!silent && daily == null) loading = true
            try {
                val api = ApiClient.getService(sessionManager)
                daily = api.getDailyReport()
                monthly = api.getMonthlyReport()
                categoryReport = api.getCategoryReport()
                insights = api.getInsights()
            } catch (_: Exception) {
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    LaunchedEffect(Unit) {
        LiveSyncBus.events.collect {
            load(silent = true)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .padding(horizontal = 16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Analytics", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
            Surface(
                shape = CircleShape,
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.size(40.dp).clip(CircleShape).clickable { showExportSheet = true }
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Download, contentDescription = "Export Reports", modifier = Modifier.size(19.dp))
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(MaterialTheme.colorScheme.surfaceVariant)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            listOf(
                "daily" to "Daily",
                "monthly" to "Monthly",
                "category" to "Categories",
                "insights" to "Insights"
            ).forEach { (key, label) ->
                val selected = tab == key
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(11.dp))
                        .background(if (selected) MaterialTheme.colorScheme.surface else Color.Transparent)
                        .clickable { tab = key }
                        .padding(vertical = 8.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1
                    )
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        if (loading) {
            ListSkeleton(count = 5)
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(bottom = 112.dp)
            ) {
                when (tab) {
                    "daily" -> {
                        val d = daily
                        if (d != null) {
                            item {
                                SummaryBannerCard(
                                    leftLabel = "Month Inflow (${d.month})",
                                    leftValue = formatInr(d.totalIncome),
                                    rightLabel = "Month Outflow",
                                    rightValue = formatInr(d.totalExpense)
                                )
                            }
                            val activeDays = d.days.filter { it.income > 0 || it.expense > 0 }
                            if (activeDays.isEmpty()) {
                                item {
                                    EmptyStateCard(
                                        icon = Icons.Filled.BarChart,
                                        title = "No daily activity",
                                        subtitle = "No transactions recorded for ${d.month} yet."
                                    )
                                }
                            } else {
                                item {
                                    Card(
                                        shape = RoundedCornerShape(20.dp),
                                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(16.dp)) {
                                            Text("Daily Cashflow Chart", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                            Spacer(Modifier.height(10.dp))
                                            CashflowBarCanvas(
                                                points = activeDays.takeLast(7).map {
                                                    ChartBarPoint(label = it.dayOfMonth.toString(), income = it.income, expense = it.expense)
                                                }
                                            )
                                        }
                                    }
                                }
                                val maxVal = activeDays.maxOfOrNull { maxOf(it.income, it.expense) }?.coerceAtLeast(1.0) ?: 1.0
                                items(activeDays) { day ->
                                    Card(
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text(day.date, fontWeight = FontWeight.Bold)
                                                Text("+${formatInr(day.income)} / -${formatInr(day.expense)}", style = MaterialTheme.typography.bodySmall)
                                            }
                                            AnimatedProgressBar((day.income / maxVal).toFloat(), CreditGreenBright, height = 5.dp)
                                            AnimatedProgressBar((day.expense / maxVal).toFloat(), DebitRedBright, height = 5.dp)
                                        }
                                    }
                                }
                            }
                        }
                    }
                    "monthly" -> {
                        val m = monthly
                        if (m != null) {
                            item {
                                SummaryBannerCard(
                                    leftLabel = "Annual Inflow (${m.year})",
                                    leftValue = formatInr(m.totalIncome),
                                    rightLabel = "Annual Outflow",
                                    rightValue = formatInr(m.totalExpense)
                                )
                            }
                            if (m.months.isNotEmpty()) {
                                item {
                                    Card(
                                        shape = RoundedCornerShape(20.dp),
                                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(16.dp)) {
                                            Text("Monthly Trend", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                            Spacer(Modifier.height(10.dp))
                                            CashflowBarCanvas(
                                                points = m.months.takeLast(6).map {
                                                    ChartBarPoint(label = it.label, income = it.income, expense = it.expense)
                                                }
                                            )
                                        }
                                    }
                                }
                            }
                            val maxVal = (m.months.maxOfOrNull { maxOf(it.income, it.expense) } ?: 1.0).coerceAtLeast(1.0)
                            items(m.months) { point ->
                                Card(
                                    shape = RoundedCornerShape(16.dp),
                                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text("${point.label} (${point.month})", fontWeight = FontWeight.Bold)
                                            Text("+${formatInr(point.income)} / -${formatInr(point.expense)}", style = MaterialTheme.typography.bodySmall)
                                        }
                                        AnimatedProgressBar((point.income / maxVal).toFloat(), CreditGreenBright, height = 5.dp)
                                        AnimatedProgressBar((point.expense / maxVal).toFloat(), DebitRedBright, height = 5.dp)
                                    }
                                }
                            }
                        }
                    }
                    "category" -> {
                        val c = categoryReport
                        if (c != null) {
                            if (c.categories.isEmpty()) {
                                item {
                                    EmptyStateCard(
                                        icon = Icons.Filled.BarChart,
                                        title = "No category expenses",
                                        subtitle = "Debit transactions will appear broken down by category here."
                                    )
                                }
                            } else {
                                item {
                                    Card(
                                        shape = RoundedCornerShape(20.dp),
                                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(16.dp)) {
                                            Text("Expense Share", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                            CategoryDonutCanvas(items = c.categories, grandTotal = c.grandTotal)
                                        }
                                    }
                                }
                                items(c.categories) { item ->
                                    val accent = parseHexColor(item.color)
                                    Card(
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                    Box(Modifier.size(10.dp).clip(CircleShape).background(accent))
                                                    Column {
                                                        Text(item.categoryName, fontWeight = FontWeight.Bold)
                                                        Text("${item.transactionCount} transactions", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                                    }
                                                }
                                                Text("${formatInr(item.totalAmount)} (${item.percentage}%)", fontWeight = FontWeight.Bold)
                                            }
                                            AnimatedProgressBar((item.percentage / 100.0).toFloat(), accent, height = 6.dp)
                                        }
                                    }
                                }
                            }
                        }
                    }
                    else -> {
                        val ins = insights
                        if (ins != null) {
                            item {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(20.dp))
                                        .background(Brush.linearGradient(listOf(Color(0xFF064E3B), Color(0xFF0E7490))))
                                        .clickable { showWrapped = true }
                                        .padding(18.dp)
                                ) {
                                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Icon(Icons.Filled.AutoAwesome, contentDescription = null, tint = Color(0xFF6EE7B7), modifier = Modifier.size(16.dp))
                                            Text("PERSONAL FINANCE WRAPPED", style = MaterialTheme.typography.labelSmall, color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold)
                                        }
                                        Text(
                                            "${ins.wrapped.persona.emoji} ${ins.wrapped.monthLabel}: ${ins.wrapped.persona.title}",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = Color.White
                                        )
                                        Text(
                                            "Tap to play your 5-slide monthly story",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = Color.White.copy(alpha = 0.8f)
                                        )
                                    }
                                }
                            }

                            item {
                                Text("Unusual Spending Alerts", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                            }
                            if (ins.unusualAlerts.isEmpty()) {
                                item {
                                    EmptyStateCard(
                                        icon = Icons.Filled.Warning,
                                        title = "Spending looks steady",
                                        subtitle = "No unusual spikes or outliers detected right now."
                                    )
                                }
                            } else {
                                items(ins.unusualAlerts) { alert ->
                                    Card(
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = WarningAmber.copy(alpha = 0.14f)),
                                        border = BorderStroke(1.dp, WarningAmber.copy(alpha = 0.35f)),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Row(
                                            Modifier.padding(14.dp).fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(Modifier.weight(1f)) {
                                                Text("${alert.title} (${alert.ratioLabel})", fontWeight = FontWeight.Bold)
                                                Text(alert.message, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            }
                                            Text(formatInr(alert.amount), fontWeight = FontWeight.ExtraBold, color = DebitRedBright)
                                        }
                                    }
                                }
                            }

                            item {
                                Row(
                                    Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("Money Leak Detector", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                    StatusPill(
                                        text = "${formatInr(ins.moneyLeaks.annualizedDrain)}/yr",
                                        containerColor = DebitRedBright.copy(alpha = 0.14f),
                                        contentColor = DebitRedBright
                                    )
                                }
                            }
                            if (ins.moneyLeaks.leaks.isEmpty()) {
                                item {
                                    EmptyStateCard(
                                        icon = Icons.Filled.BarChart,
                                        title = "No money leaks spotted",
                                        subtitle = "No frequent small debits detected in the last 60 days."
                                    )
                                }
                            } else {
                                items(ins.moneyLeaks.leaks) { leak ->
                                    val accent = parseHexColor(leak.categoryColor, WarningAmber)
                                    Card(
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Column(Modifier.weight(1f)) {
                                                    Text(leak.name, fontWeight = FontWeight.Bold)
                                                    Text(
                                                        "${leak.count} taps • avg ${formatInr(leak.avgAmount)}",
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                                    )
                                                }
                                                Column(horizontalAlignment = Alignment.End) {
                                                    Text(formatInr(leak.totalAmount), fontWeight = FontWeight.ExtraBold, color = DebitRedBright)
                                                    Text("~${formatInr(leak.annualizedImpact)}/yr", style = MaterialTheme.typography.labelSmall, color = WarningAmber)
                                                }
                                            }
                                            AnimatedProgressBar((leak.sharePct / 100f).coerceIn(0f, 1f), accent, height = 5.dp)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showWrapped && insights?.wrapped != null) {
        FinanceWrappedDialog(
            wrapped = insights!!.wrapped,
            onDismiss = { showWrapped = false }
        )
    }

    if (showExportSheet) {
        ExportFormatSheet(
            onDismiss = { showExportSheet = false },
            onExportPdf = {
                scope.launch {
                    try {
                        val body = ApiClient.getService(sessionManager).exportPdf().body() ?: return@launch
                        saveAndShareExportFile(context, body, "cashcue-statement.pdf", "application/pdf", "Export PDF Statement")
                        onShowToast("PDF Statement ready", ToastType.SUCCESS)
                    } catch (e: Exception) {
                        onShowToast(e.message ?: "PDF export failed", ToastType.ERROR)
                    }
                }
            },
            onExportExcel = {
                scope.launch {
                    try {
                        val body = ApiClient.getService(sessionManager).exportExcel().body() ?: return@launch
                        saveAndShareExportFile(
                            context,
                            body,
                            "cashcue-transactions.xlsx",
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                            "Export Excel"
                        )
                        onShowToast("Excel (.xlsx) ready", ToastType.SUCCESS)
                    } catch (e: Exception) {
                        onShowToast(e.message ?: "Excel export failed", ToastType.ERROR)
                    }
                }
            },
            onExportCsv = {
                scope.launch {
                    try {
                        val body = ApiClient.getService(sessionManager).exportCsv().body() ?: return@launch
                        saveAndShareExportFile(context, body, "cashcue-transactions.csv", "text/csv", "Export CSV")
                        onShowToast("CSV ready", ToastType.SUCCESS)
                    } catch (e: Exception) {
                        onShowToast(e.message ?: "CSV export failed", ToastType.ERROR)
                    }
                }
            }
        )
    }
}

@Composable
private fun SummaryBannerCard(
    leftLabel: String,
    leftValue: String,
    rightLabel: String,
    rightValue: String
) {
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(Modifier.padding(16.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text(leftLabel, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(leftValue, color = CreditGreenBright, fontWeight = FontWeight.ExtraBold)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(rightLabel, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(rightValue, color = DebitRedBright, fontWeight = FontWeight.ExtraBold)
            }
        }
    }
}
