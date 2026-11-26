package com.cashcue.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.List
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
import com.cashcue.app.data.model.TransactionTotals
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.ui.components.AvatarCircle
import com.cashcue.app.ui.components.EmptyStateCard
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.shortDate
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.DebitRedBright
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TransactionsScreen(
    sessionManager: SessionManager,
    initialBankId: Int? = null,
    onOpenDetail: (Int) -> Unit,
    onShowToast: (String, ToastType) -> Unit = { _, _ -> }
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var selectedType by remember { mutableStateOf("all") }
    var search by remember { mutableStateOf("") }
    var bankFilterId by remember { mutableStateOf(initialBankId) }
    var transactions by remember { mutableStateOf<List<TransactionDto>>(emptyList()) }
    var totals by remember { mutableStateOf(TransactionTotals()) }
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
                totals = txRes.totals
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
            TopAppBar(title = { Text("Transactions", fontWeight = FontWeight.ExtraBold) })
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showAddDialog = true },
                shape = RoundedCornerShape(16.dp),
                containerColor = MaterialTheme.colorScheme.primary
            ) {
                Icon(Icons.Filled.Add, contentDescription = "Add Transaction")
            }
        }
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).padding(horizontal = 16.dp)) {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("Credits", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("+${formatInr(totals.credit)}", color = CreditGreenBright, fontWeight = FontWeight.Bold)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("Debits", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("-${formatInr(totals.debit)}", color = DebitRedBright, fontWeight = FontWeight.Bold)
                    }
                }
            }

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("all" to "All", "credit" to "Credit", "debit" to "Debit").forEach { (key, label) ->
                    FilterChip(
                        selected = selectedType == key,
                        onClick = { selectedType = key },
                        label = { Text(label, fontWeight = FontWeight.SemiBold) }
                    )
                }
                if (bankFilterId != null) {
                    FilterChip(
                        selected = true,
                        onClick = { bankFilterId = null },
                        label = { Text("Clear Bank") }
                    )
                }
            }

            OutlinedTextField(
                value = search,
                onValueChange = { search = it },
                placeholder = { Text("Search merchant, bank, UPI ref...") },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                trailingIcon = {
                    TextButton(onClick = { load() }) { Text("Go", fontWeight = FontWeight.Bold) }
                },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)
            )

            if (loading) {
                ListSkeleton(count = 5)
            } else if (transactions.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Filled.List,
                    title = "No transactions found",
                    subtitle = "Try clearing filters or tap + to add a manual transaction."
                )
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 84.dp)
                ) {
                    items(transactions) { tx ->
                        val isCredit = tx.type == "credit"
                        Card(
                            onClick = { onOpenDetail(tx.id) },
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp).fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                AvatarCircle(name = tx.counterparty.ifBlank { tx.bankName }, isCredit = isCredit)
                                Column(Modifier.weight(1f)) {
                                    Text(tx.counterparty.ifBlank { tx.bankName }, fontWeight = FontWeight.Bold, maxLines = 1)
                                    Text(
                                        "${tx.bankName} ${tx.accountNumberMasked}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Spacer(Modifier.height(4.dp))
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        StatusPill(
                                            text = tx.categoryName,
                                            containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                            contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                        StatusPill(
                                            text = if (tx.source == "notification") "Auto" else "Manual",
                                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                                        )
                                    }
                                    Spacer(Modifier.height(2.dp))
                                    Text(
                                        shortDate(tx.transactionDate),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Text(
                                    text = "${if (isCredit) "+" else "-"}${formatInr(tx.amount)}",
                                    color = if (isCredit) CreditGreenBright else DebitRedBright,
                                    fontWeight = FontWeight.ExtraBold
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
                        onShowToast("Transaction added", ToastType.SUCCESS)
                        load()
                    } catch (e: Exception) {
                        onShowToast(e.message ?: "Failed to save transaction", ToastType.ERROR)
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
        title = { Text("Add Manual Transaction", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = type == "debit", onClick = { type = "debit" }, label = { Text("Debit") })
                    FilterChip(selected = type == "credit", onClick = { type = "credit" }, label = { Text("Credit") })
                }
                OutlinedTextField(value = amount, onValueChange = { amount = it }, label = { Text("Amount (INR)") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                OutlinedTextField(value = bankName, onValueChange = { bankName = it }, label = { Text("Bank Name") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                OutlinedTextField(value = counterparty, onValueChange = { counterparty = it }, label = { Text("Sender / Receiver") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                OutlinedTextField(value = upiRef, onValueChange = { upiRef = it }, label = { Text("UPI Reference") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                OutlinedTextField(value = description, onValueChange = { description = it }, label = { Text("Description") }, shape = RoundedCornerShape(12.dp))
                if (categories.isNotEmpty()) {
                    Text(
                        "Category is auto-detected from merchant/description.",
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
