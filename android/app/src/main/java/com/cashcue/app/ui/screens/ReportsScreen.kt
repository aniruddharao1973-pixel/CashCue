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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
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
fun ReportsScreen(sessionManager: SessionManager) {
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
                title = { Text("Reports", fontWeight = FontWeight.Bold) },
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
                                context.startActivity(Intent.createChooser(share, "Export CSV"))
                            } catch (_: Exception) {}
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
                FilterChip(selected = tab == "daily", onClick = { tab = "daily" }, label = { Text("Daily") })
                FilterChip(selected = tab == "monthly", onClick = { tab = "monthly" }, label = { Text("Monthly") })
                FilterChip(selected = tab == "category", onClick = { tab = "category" }, label = { Text("Category") })
            }
            Spacer(Modifier.height(10.dp))

            if (loading) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 24.dp)) {
                    when (tab) {
                        "daily" -> {
                            val d = daily
                            if (d != null) {
                                item {
                                    Card(Modifier.fillMaxWidth()) {
                                        Row(Modifier.padding(14.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text("Income: ${formatInr(d.totalIncome)}", color = CreditGreen, fontWeight = FontWeight.Bold)
                                            Text("Expense: ${formatInr(d.totalExpense)}", color = DebitRed, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                                items(d.days.filter { it.income > 0 || it.expense > 0 }) { day ->
                                    Card(Modifier.fillMaxWidth()) {
                                        Row(Modifier.padding(12.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text(day.date, fontWeight = FontWeight.Medium)
                                            Text("+${formatInr(day.income)} / -${formatInr(day.expense)}")
                                        }
                                    }
                                }
                            }
                        }
                        "monthly" -> {
                            val m = monthly
                            if (m != null) {
                                item {
                                    Card(Modifier.fillMaxWidth()) {
                                        Row(Modifier.padding(14.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text("Year Income: ${formatInr(m.totalIncome)}", color = CreditGreen, fontWeight = FontWeight.Bold)
                                            Text("Year Expense: ${formatInr(m.totalExpense)}", color = DebitRed, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                                items(m.months) { point ->
                                    Card(Modifier.fillMaxWidth()) {
                                        Row(Modifier.padding(12.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text("${point.label} (${point.month})", fontWeight = FontWeight.Medium)
                                            Text("+${formatInr(point.income)} / -${formatInr(point.expense)}")
                                        }
                                    }
                                }
                            }
                        }
                        else -> {
                            val c = categoryReport
                            if (c != null) {
                                item {
                                    Text("Total Expense: ${formatInr(c.grandTotal)}", fontWeight = FontWeight.Bold)
                                }
                                items(c.categories) { item ->
                                    Card(Modifier.fillMaxWidth()) {
                                        Row(Modifier.padding(12.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Column {
                                                Text(item.categoryName, fontWeight = FontWeight.SemiBold)
                                                Text("${item.transactionCount} transactions", style = MaterialTheme.typography.bodySmall)
                                            }
                                            Text("${formatInr(item.totalAmount)} (${item.percentage}%)", fontWeight = FontWeight.Bold)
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
