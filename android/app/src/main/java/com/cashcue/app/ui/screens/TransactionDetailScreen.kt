package com.cashcue.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.CategoryDto
import com.cashcue.app.data.model.TransactionDto
import com.cashcue.app.data.model.UpdateTransactionRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.shortDate
import com.cashcue.app.ui.theme.CreditGreen
import com.cashcue.app.ui.theme.DebitRed
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TransactionDetailScreen(
    sessionManager: SessionManager,
    transactionId: Int,
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var tx by remember { mutableStateOf<TransactionDto?>(null) }
    var categories by remember { mutableStateOf<List<CategoryDto>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var showEdit by remember { mutableStateOf(false) }

    fun load() {
        scope.launch {
            loading = true
            try {
                val api = ApiClient.getService(sessionManager)
                tx = api.getTransaction(transactionId).transaction
                categories = api.listCategories().categories
            } catch (_: Exception) {
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(transactionId) { load() }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Transaction Details") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    if (tx != null) {
                        IconButton(onClick = { showEdit = true }) {
                            Icon(Icons.Filled.Edit, contentDescription = "Edit")
                        }
                        IconButton(
                            onClick = {
                                scope.launch {
                                    try {
                                        ApiClient.getService(sessionManager).deleteTransaction(transactionId)
                                        onBack()
                                    } catch (_: Exception) {}
                                }
                            }
                        ) {
                            Icon(Icons.Filled.Delete, contentDescription = "Delete")
                        }
                    }
                }
            )
        }
    ) { padding ->
        if (loading || tx == null) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                if (loading) CircularProgressIndicator() else Text("Transaction not found")
            }
            return@Scaffold
        }

        val item = tx!!
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp)) {
                    Text(
                        text = item.type.uppercase(),
                        style = MaterialTheme.typography.labelLarge,
                        color = if (item.type == "credit") CreditGreen else DebitRed
                    )
                    Text(
                        text = "${if (item.type == "credit") "+" else "-"}${formatInr(item.amount)}",
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                        color = if (item.type == "credit") CreditGreen else DebitRed
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(shortDate(item.transactionDate), color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    DetailRow("Bank Name", item.bankName)
                    DetailRow("Account Number", item.accountNumberMasked.ifBlank { "N/A" })
                    DetailRow("Sender / Receiver", item.counterparty.ifBlank { "N/A" })
                    DetailRow("Category", item.categoryName)
                    DetailRow("UPI Reference", item.upiReference.ifBlank { "N/A" })
                    DetailRow("Payment App", item.paymentApp.ifBlank { "Manual" })
                    DetailRow("Source", if (item.source == "notification") "Auto Notification" else "Manual")
                    DetailRow("Description", item.description.ifBlank { "-" })
                }
            }

            if (categories.isNotEmpty()) {
                Text("Update Category", fontWeight = FontWeight.Bold)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    categories.take(4).forEach { cat ->
                        FilterChip(
                            selected = item.categoryId == cat.id,
                            onClick = {
                                scope.launch {
                                    tx = ApiClient.getService(sessionManager)
                                        .updateTransaction(item.id, UpdateTransactionRequest(categoryId = cat.id))
                                        .transaction
                                }
                            },
                            label = { Text(cat.name) }
                        )
                    }
                }
            }

            if (item.rawNotification.isNotBlank()) {
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp)) {
                        Text("Original Notification", fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(4.dp))
                        Text(item.rawNotification, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }

    if (showEdit && tx != null) {
        val current = tx!!
        var amount by remember { mutableStateOf(current.amount.toString()) }
        var counterparty by remember { mutableStateOf(current.counterparty) }
        var description by remember { mutableStateOf(current.description) }

        AlertDialog(
            onDismissRequest = { showEdit = false },
            title = { Text("Edit Transaction") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = amount, onValueChange = { amount = it }, label = { Text("Amount") })
                    OutlinedTextField(value = counterparty, onValueChange = { counterparty = it }, label = { Text("Counterparty") })
                    OutlinedTextField(value = description, onValueChange = { description = it }, label = { Text("Description") })
                }
            },
            confirmButton = {
                Button(onClick = {
                    val amt = amount.toDoubleOrNull() ?: return@Button
                    scope.launch {
                        tx = ApiClient.getService(sessionManager).updateTransaction(
                            current.id,
                            UpdateTransactionRequest(amount = amt, counterparty = counterparty, description = description)
                        ).transaction
                        showEdit = false
                    }
                }) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showEdit = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun DetailRow(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, fontWeight = FontWeight.Medium)
    }
}
