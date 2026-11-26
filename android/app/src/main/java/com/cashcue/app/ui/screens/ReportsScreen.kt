package com.cashcue.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Download
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.CategoryReportResponse
import com.cashcue.app.data.model.DailyReportResponse
import com.cashcue.app.data.model.MonthlyReportResponse
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.CreditGreen
import com.cashcue.app.ui.theme.DebitRed
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportsScreen(
    activity: FragmentActivity,
    sessionManager: SessionManager
) {
    val scope = rememberCoroutineScope()
    var tab by remember { mutableStateOf("daily") }
    var daily by remember { mutableStateOf<DailyReportResponse?>(null) }
    var monthly by remember { mutableStateOf<MonthlyReportResponse?>(null) }
    var categoryReport by remember { mutableStateOf<CategoryReportResponse?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        scope.launch {
            loading = true
            error = null
            try {
                val api = ApiClient.create(sessionManager)
                daily = api.getDailyReport()
                monthly = api.getMonthlyReport()
                categoryReport = api.getCategoryReport()
            } catch (e: Exception) {
                error = e.message ?: "Failed to load reports"
            } finally {
                loading = false
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Reports") },
                actions = {
                    IconButton(onClick = {
                        scope.launch {
                            try {
                                val csv = ApiClient.create(sessionManager).exportCsv().string()
                                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/csv"
                                    putExtra(Intent.EXTRA_SUBJECT, "CashCue Transactions CSV")
                                    putExtra(Intent.EXTRA_TEXT, csv)
                                }
                                activity.startActivity(Intent.createChooser(sendIntent, "Export CSV"))
                            } catch (e: Exception) {
                                error = e.message ?: "Export failed"
                            }
                        }
                    }) {
                        Icon(Icons.Default.Download, contentDescription = "Export CSV")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp)
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = tab == "daily", onClick = { tab = "daily" }, label = { Text("Daily") })
                FilterChip(selected = tab == "monthly", onClick = { tab = "monthly" }, label = { Text("Monthly") })
                FilterChip(selected = tab == "category", onClick = { tab = "category" }, label = { Text("Categories") })
            }

            error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            Spacer(modifier = Modifier.height(8.dp))

            if (loading) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    when (tab) {
                        "daily" -> {
                            val d = daily
                            if (d != null) {
                                item {
                                    ReportSummaryCard(
                                        title = "Month ${d.month}",
                                        income = d.totalIncome,
                                        expense = d.totalExpense
                                    )
                                }
                                items(d.days.filter { it.income > 0 || it.expense > 0 }) { day ->
                                    Card(Modifier.fillMaxWidth()) {
                                        Row(
                                            Modifier.padding(12.dp).fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Text(day.date, fontWeight = FontWeight.Medium)
                                            Column(horizontalAlignment = Alignment.End) {
                                                Text("+${formatInr(day.income)}", color = CreditGreen, style = MaterialTheme.typography.bodySmall)
                                                Text("-${formatInr(day.expense)}", color = DebitRed, style = MaterialTheme.typography.bodySmall)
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
                                    ReportSummaryCard(
                                        title = "Year ${m.year}",
                                        income = m.totalIncome,
                                        expense = m.totalExpense
                                    )
                                }
                                items(m.months) { itemMonth ->
                                    Card(Modifier.fillMaxWidth()) {
                                        Row(
                                            Modifier.padding(12.dp).fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Text("${itemMonth.label} (${itemMonth.month})", fontWeight = FontWeight.Medium)
                                            Column(horizontalAlignment = Alignment.End) {
                                                Text("+${formatInr(itemMonth.income)}", color = CreditGreen, style = MaterialTheme.typography.bodySmall)
                                                Text("-${formatInr(itemMonth.expense)}", color = DebitRed, style = MaterialTheme.typography.bodySmall)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        "category" -> {
                            val c = categoryReport
                            if (c != null) {
                                items(c.categories) { cat ->
                                    Card(Modifier.fillMaxWidth()) {
                                        Row(
                                            Modifier.padding(12.dp).fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Column {
                                                Text(cat.categoryName, fontWeight = FontWeight.SemiBold)
                                                Text("${cat.transactionCount} txns (${cat.percentage}%)", style = MaterialTheme.typography.bodySmall)
                                            }
                                            Text(formatInr(cat.totalAmount), fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                            }
                        }
                    }
                    item { Spacer(modifier = Modifier.height(16.dp)) }
                }
            }
        }
    }
}

@Composable
private fun ReportSummaryCard(title: String, income: Double, expense: Double) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(6.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Income: ${formatInr(income)}", color = CreditGreen, fontWeight = FontWeight.Bold)
                Text("Expense: ${formatInr(expense)}", color = DebitRed, fontWeight = FontWeight.Bold)
            }
        }
    }
}
