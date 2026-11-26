package com.cashcue.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Download
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.CategoryReportResponse
import com.cashcue.app.data.model.DailyReportResponse
import com.cashcue.app.data.model.MonthlyReportResponse
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.components.AnimatedProgressBar
import com.cashcue.app.ui.components.CashflowBarCanvas
import com.cashcue.app.ui.components.CategoryDonutCanvas
import com.cashcue.app.ui.components.ChartBarPoint
import com.cashcue.app.ui.components.EmptyStateCard
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.components.parseHexColor
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.DebitRedBright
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
    var loading by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        scope.launch {
            loading = true
            try {
                val api = ApiClient.getService(sessionManager)
                daily = api.getDailyReport()
                monthly = api.getMonthlyReport()
                categoryReport = api.getCategoryReport()
            } catch (_: Exception) {
            } finally {
                loading = false
            }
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
                modifier = Modifier.size(40.dp).clip(CircleShape).clickable {
                    scope.launch {
                        try {
                            val res = ApiClient.getService(sessionManager).exportCsv()
                            val csvText = res.body()?.string() ?: return@launch
                            val share = Intent(Intent.ACTION_SEND).apply {
                                type = "text/csv"
                                putExtra(Intent.EXTRA_SUBJECT, "CashCue Transactions CSV")
                                putExtra(Intent.EXTRA_TEXT, csvText)
                            }
                            onShowToast("CSV ready to share", ToastType.SUCCESS)
                            context.startActivity(Intent.createChooser(share, "Export CSV"))
                        } catch (e: Exception) {
                            onShowToast(e.message ?: "CSV export failed", ToastType.ERROR)
                        }
                    }
                }
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Download, contentDescription = "Export CSV", modifier = Modifier.size(19.dp))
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
            listOf("daily" to "Daily", "monthly" to "Monthly", "category" to "Categories").forEach { (key, label) ->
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
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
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
                    else -> {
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
                }
            }
        }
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
