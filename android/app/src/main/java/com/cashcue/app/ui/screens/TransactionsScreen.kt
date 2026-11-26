package com.cashcue.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.BankAccountDto
import com.cashcue.app.data.model.CategoryDto
import com.cashcue.app.data.model.CreateTransactionRequest
import com.cashcue.app.data.model.TransactionDto
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.shortDate
import com.cashcue.app.ui.theme.CreditGreen
import com.cashcue.app.ui.theme.DebitRed
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TransactionsScreen(
    sessionManager: SessionManager,
    initialBankId: Int? = null,
    onOpenDetail: (Int) -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var selectedType by remember { mutableStateOf("all") }
    var search by remember { mutableStateOf("") }
    var bankFilterId by remember { mutableStateOf(initialBankId) }
    var transactions by remember { mutableStateOf<List<TransactionDto>>(emptyList()) }
    var banks by remember { mutableStateOf<List<BankAccountDto>>(emptyList()) }
    var categories by remember { mutableStateOf<List<CategoryDto>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var showAddDialog by remember { mutableStateOf(false) }

    fun load() {
        scope.launch {
            loading = true
            try {
                BankNotificationListenerService.flushPending(context)
                val api = ApiClient.getService(sessionManager)
                val txRes = api.listTransactions(
                    type = if (selectedType == "all") null else selectedType,
                    search = search.ifBlank { null },
                    bankAccountId = bankFilterId
                )
                transactions = txRes.transactions
                banks = api.listBanks().banks
                categories = api.listCategories().categories
            } catch (_: Exception) {
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(selectedType, bankFilterId) { load() }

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
            TopAppBar(title = { Text("Transactions", fontWeight = FontWeight.Bold) })
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { showAddDialog = true }) {
                Icon(Icons.Filled.Add, contentDescription = "Add Transaction")
            }
        }
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).padding(horizontal = 16.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("all" to "All", "credit" to "Credit", "debit" to "Debit").forEach { (key, label) ->
                    FilterChip(
                        selected = selectedType == key,
                        onClick = { selectedType = key },
                        label = { Text(label) }
                    )
                }
                if (bankFilterId != null) {
                    FilterChip(
                        selected = true,
                        onClick = { bankFilterId = null },
                        label = { Text("Clear Bank Filter") }
                    )
                }
            }

            OutlinedTextField(
                value = search,
                onValueChange = { search = it },
                placeholder = { Text("Search merchant, bank, UPI ref...") },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                trailingIcon = {
                    TextButton(onClick = { load() }) { Text("Go") }
                },
                singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)
            )

            if (loading) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else if (transactions.isEmpty()) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No transactions found.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(bottom = 80.dp)
                ) {
                    items(transactions) { tx ->
                        Card(onClick = { onOpenDetail(tx.id) }, modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier.padding(14.dp).fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text(tx.counterparty.ifBlank { tx.bankName }, fontWeight = FontWeight.SemiBold)
                                    Text(
                                        "${tx.bankName} ${tx.accountNumberMasked} • ${tx.categoryName}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Text(
                                        "${shortDate(tx.transactionDate)} • ${if (tx.source == "notification") "Auto" else "Manual"}",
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

    if (showAddDialog) {
        AddTransactionDialog(
            banks = banks,
            categories = categories,
            onDismiss = { showAddDialog = false },
            onSave = { req ->
                scope.launch {
                    try {
                        ApiClient.getService(sessionManager).createTransaction(req)
                        showAddDialog = false
                        load()
                    } catch (_: Exception) {
                    }
                }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AddTransactionDialog(
    banks: List<BankAccountDto>,
    categories: List<CategoryDto>,
    onDismiss: () -> Unit,
    onSave: (CreateTransactionRequest) -> Unit
) {
    var type by remember { mutableStateOf("debit") }
    var amount by remember { mutableStateOf("") }
    var bankName by remember { mutableStateOf(banks.firstOrNull()?.bankName ?: "") }
    var counterparty by remember { mutableStateOf("") }
    var upiRef by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add Manual Transaction") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = type == "debit", onClick = { type = "debit" }, label = { Text("Debit") })
                    FilterChip(selected = type == "credit", onClick = { type = "credit" }, label = { Text("Credit") })
                }
                OutlinedTextField(value = amount, onValueChange = { amount = it }, label = { Text("Amount (INR)") }, singleLine = true)
                OutlinedTextField(value = bankName, onValueChange = { bankName = it }, label = { Text("Bank Name") }, singleLine = true)
                OutlinedTextField(value = counterparty, onValueChange = { counterparty = it }, label = { Text("Sender / Receiver") }, singleLine = true)
                OutlinedTextField(value = upiRef, onValueChange = { upiRef = it }, label = { Text("UPI Reference") }, singleLine = true)
                OutlinedTextField(value = description, onValueChange = { description = it }, label = { Text("Description") })
                if (categories.isNotEmpty()) {
                    Text(
                        "Category will be auto-detected from description/merchant.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val amt = amount.toDoubleOrNull() ?: return@Button
                    if (amt <= 0) return@Button
                    onSave(
                        CreateTransactionRequest(
                            type = type,
                            amount = amt,
                            bankAccountId = banks.firstOrNull { it.bankName.equals(bankName, ignoreCase = true) }?.id,
                            bankName = bankName,
                            counterparty = counterparty,
                            upiReference = upiRef,
                            description = description
                        )
                    )
                }
            ) { Text("Save") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}
