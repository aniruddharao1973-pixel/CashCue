package com.cashcue.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.DashboardSummary
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.shortDate
import com.cashcue.app.ui.theme.CreditGreen
import com.cashcue.app.ui.theme.DebitRed
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    sessionManager: SessionManager,
    onOpenTransaction: (Int) -> Unit,
    onOpenCategories: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var summary by remember { mutableStateOf<DashboardSummary?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    fun load() {
        scope.launch {
            loading = true
            error = null
            try {
                BankNotificationListenerService.flushPending(context)
                summary = ApiClient.getService(sessionManager).getDashboard()
            } catch (e: Exception) {
                error = e.message ?: "Failed to load dashboard"
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                load()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("CashCue Dashboard", fontWeight = FontWeight.Bold) },
                actions = {
                    IconButton(onClick = onOpenCategories) {
                        Icon(Icons.Filled.Category, contentDescription = "Categories")
                    }
                    IconButton(onClick = { load() }) {
                        Icon(Icons.Filled.Refresh, contentDescription = "Refresh")
                    }
                }
            )
        }
    ) { padding ->
        if (loading && summary == null) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
            return@Scaffold
        }

        val data = summary
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (error != null) {
                item {
                    Text(error!!, color = MaterialTheme.colorScheme.error)
                }
            }

            if (data != null) {
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        KpiCard("Total Income", formatInr(data.totalIncome), CreditGreen, Modifier.weight(1f))
                        KpiCard("Total Expenses", formatInr(data.totalExpenses), DebitRed, Modifier.weight(1f))
                    }
                }
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        KpiCard("Today's Income", formatInr(data.todayIncome), CreditGreen, Modifier.weight(1f))
                        KpiCard("Today's Expenses", formatInr(data.todayExpenses), DebitRed, Modifier.weight(1f))
                    }
                }
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        KpiCard("Monthly Income", formatInr(data.monthlyIncome), CreditGreen, Modifier.weight(1f))
                        KpiCard("Monthly Expenses", formatInr(data.monthlyExpenses), DebitRed, Modifier.weight(1f))
                    }
                }

                item {
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(14.dp)) {
                            Text("Income vs Expense (Last 6 Months)", fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(10.dp))
                            val maxVal = (data.monthlyChart.maxOfOrNull { maxOf(it.income, it.expense) } ?: 1.0).coerceAtLeast(1.0)
                            data.monthlyChart.forEach { point ->
                                Text(
                                    text = "${point.label}: In ${formatInr(point.income)} | Out ${formatInr(point.expense)}",
                                    style = MaterialTheme.typography.bodySmall
                                )
                                Spacer(Modifier.height(4.dp))
                                Box(
                                    Modifier
                                        .fillMaxWidth((point.income / maxVal).toFloat().coerceIn(0.02f, 1f))
                                        .height(6.dp)
                                        .background(CreditGreen, RoundedCornerShape(3.dp))
                                )
                                Spacer(Modifier.height(3.dp))
                                Box(
                                    Modifier
                                        .fillMaxWidth((point.expense / maxVal).toFloat().coerceIn(0.02f, 1f))
                                        .height(6.dp)
                                        .background(DebitRed, RoundedCornerShape(3.dp))
                                )
                                Spacer(Modifier.height(8.dp))
                            }
                        }
                    }
                }

                item {
                    Text("Recent Transactions", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                }

                if (data.recentTransactions.isEmpty()) {
                    item {
                        Text("No transactions yet.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                } else {
                    items(data.recentTransactions) { tx ->
                        Card(
                            onClick = { onOpenTransaction(tx.id) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp).fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        text = tx.counterparty.ifBlank { tx.bankName },
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    Text(
                                        text = "${tx.bankName} ${tx.accountNumberMasked} • ${tx.categoryName}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Text(
                                        text = shortDate(tx.transactionDate),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Text(
                                    text = "${if (tx.type == "credit") "+" else "-"}${formatInr(tx.amount)}",
                                    color = if (tx.type == "credit") CreditGreen else DebitRed,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun KpiCard(title: String, value: String, color: Color, modifier: Modifier = Modifier) {
    Card(modifier = modifier) {
        Column(Modifier.padding(12.dp)) {
            Text(title, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(4.dp))
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = color)
        }
    }
}
