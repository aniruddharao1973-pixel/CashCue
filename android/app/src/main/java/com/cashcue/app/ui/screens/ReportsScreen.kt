package com.cashcue.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Download
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.CategoryReportResponse
import com.cashcue.app.data.model.DailyReportResponse
import com.cashcue.app.data.model.MonthlyReportResponse
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.components.AnimatedProgressBar
import com.cashcue.app.ui.components.EmptyStateCard
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.DebitRedBright
import com.cashcue.app.ui.theme.PrimaryIndigoBright
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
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

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Reports & Analytics", fontWeight = FontWeight.ExtraBold) },
                actions = {
                    IconButton(onClick = {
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
                    }) {
                        Icon(Icons.Filled.Download, contentDescription = "Export CSV")
                    }
                }
            )
        }
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).padding(horizontal = 16.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = tab == "daily", onClick = { tab = "daily" }, label = { Text("Daily", fontWeight = FontWeight.SemiBold) })
                FilterChip(selected = tab == "monthly", onClick = { tab = "monthly" }, label = { Text("Monthly", fontWeight = FontWeight.SemiBold) })
                FilterChip(selected = tab == "category", onClick = { tab = "category" }, label = { Text("Category", fontWeight = FontWeight.SemiBold) })
            }
            Spacer(Modifier.height(10.dp))

            if (loading) {
                ListSkeleton(count = 5)
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp)) {
                    when (tab) {
                        "daily" -> {
                            val d = daily
                            if (d != null) {
                                item {
                                    SummaryBannerCard(
                                        leftLabel = "Month Income (${d.month})",
                                        leftValue = formatInr(d.totalIncome),
                                        rightLabel = "Month Expense",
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
                                    val maxVal = activeDays.maxOfOrNull { maxOf(it.income, it.expense) }?.coerceAtLeast(1.0) ?: 1.0
                                    items(activeDays) { day ->
                                        Card(
                                            shape = RoundedCornerShape(14.dp),
                                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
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
                                        leftLabel = "Annual Income (${m.year})",
                                        leftValue = formatInr(m.totalIncome),
                                        rightLabel = "Annual Expense",
                                        rightValue = formatInr(m.totalExpense)
                                    )
                                }
                                val maxVal = (m.months.maxOfOrNull { maxOf(it.income, it.expense) } ?: 1.0).coerceAtLeast(1.0)
                                items(m.months) { point ->
                                    Card(
                                        shape = RoundedCornerShape(14.dp),
                                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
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
                                item {
                                    Card(
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Row(Modifier.padding(16.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text("Total Expense", fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            Text(formatInr(c.grandTotal), fontWeight = FontWeight.ExtraBold, color = DebitRedBright)
                                        }
                                    }
                                }
                                if (c.categories.isEmpty()) {
                                    item {
                                        EmptyStateCard(
                                            icon = Icons.Filled.BarChart,
                                            title = "No category expenses",
                                            subtitle = "Debit transactions will appear broken down by category here."
                                        )
                                    }
                                } else {
                                    items(c.categories) { item ->
                                        Card(
                                            shape = RoundedCornerShape(14.dp),
                                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                    Column {
                                                        Text(item.categoryName, fontWeight = FontWeight.Bold)
                                                        Text("${item.transactionCount} transactions", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                                    }
                                                    Text("${formatInr(item.totalAmount)} (${item.percentage}%)", fontWeight = FontWeight.Bold)
                                                }
                                                AnimatedProgressBar((item.percentage / 100.0).toFloat(), PrimaryIndigoBright, height = 6.dp)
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
}

@Composable
private fun SummaryBannerCard(
    leftLabel: String,
    leftValue: String,
    rightLabel: String,
    rightValue: String
) {
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(Modifier.padding(16.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text(leftLabel, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(leftValue, color = CreditGreenBright, fontWeight = FontWeight.ExtraBold)
            }
            Column(horizontalAlignment = androidx.compose.ui.Alignment.End) {
                Text(rightLabel, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(rightValue, color = DebitRedBright, fontWeight = FontWeight.ExtraBold)
            }
        }
    }
}
