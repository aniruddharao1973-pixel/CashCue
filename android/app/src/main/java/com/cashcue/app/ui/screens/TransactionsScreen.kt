package com.cashcue.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.cashcue.app.data.LiveSyncBus
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.BankAccountDto
import com.cashcue.app.data.model.CategoryDto
import com.cashcue.app.data.model.CreateTransactionRequest
import com.cashcue.app.data.model.TransactionDto
import com.cashcue.app.data.model.TransactionTotals
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.ui.components.EmptyStateCard
import com.cashcue.app.ui.components.ExportFormatSheet
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.components.TransactionFeedRow
import com.cashcue.app.ui.dateGroupLabel
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.saveAndShareExportFile
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.DebitRedBright
import com.cashcue.app.ui.theme.EmeraldPrimary
import com.cashcue.app.ui.theme.HeroObsidianGradient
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
    var showAddSheet by remember { mutableStateOf(false) }
    var showExportSheet by remember { mutableStateOf(false) }

    fun load(silent: Boolean = false) {
        scope.launch {
            if (!silent && transactions.isEmpty()) loading = true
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

    LaunchedEffect(Unit) {
        LiveSyncBus.events.collect {
            load(silent = true)
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                load(silent = true)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val grouped = remember(transactions) {
        transactions.groupBy { dateGroupLabel(it.transactionDate) }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        "Ledger",
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        text = "${transactions.size} recorded ${if (transactions.size == 1) "entry" else "entries"}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        shape = CircleShape,
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .clickable { load() }
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Icons.Filled.Refresh, contentDescription = "Refresh", modifier = Modifier.size(18.dp))
                        }
                    }
                    OutlinedButton(
                        onClick = { showExportSheet = true },
                        shape = RoundedCornerShape(14.dp),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                        modifier = Modifier.height(40.dp)
                    ) {
                        Icon(Icons.Filled.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Export", fontWeight = FontWeight.Bold, maxLines = 1)
                    }
                }
            }

            // Obsidian Hero Ledger Summary Card
            val net = totals.credit - totals.debit
            val flowTotal = (totals.credit + totals.debit).coerceAtLeast(1.0)
            val inflowRatio = (totals.credit / flowTotal).toFloat().coerceIn(0f, 1f)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 12.dp)
                    .clip(RoundedCornerShape(22.dp))
                    .background(HeroObsidianGradient)
                    .border(1.dp, EmeraldPrimary.copy(alpha = 0.28f), RoundedCornerShape(22.dp))
                    .padding(16.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "FILTERED NET FLOW",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color(0xFF6EE7B7),
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = formatInr(net),
                                style = MaterialTheme.typography.headlineSmall,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = (if (net >= 0) EmeraldPrimary else Color(0xFFFB7185)).copy(alpha = 0.18f)
                        ) {
                            Text(
                                text = if (net >= 0) "SURPLUS" else "DEFICIT",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.ExtraBold,
                                color = if (net >= 0) Color(0xFF6EE7B7) else Color(0xFFFDA4AF),
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.08f))
                                .padding(horizontal = 12.dp, vertical = 9.dp)
                        ) {
                            Column {
                                Text("Inflow", style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.7f))
                                Text("+${formatInr(totals.credit)}", color = Color(0xFF6EE7B7), fontWeight = FontWeight.ExtraBold)
                            }
                        }
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.08f))
                                .padding(horizontal = 12.dp, vertical = 9.dp)
                        ) {
                            Column {
                                Text("Outflow", style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.7f))
                                Text("-${formatInr(totals.debit)}", color = Color(0xFFFDA4AF), fontWeight = FontWeight.ExtraBold)
                            }
                        }
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                            .clip(RoundedCornerShape(50))
                            .background(Color(0xFFFB7185))
                    ) {
                        if (inflowRatio > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth(inflowRatio)
                                    .fillMaxHeight()
                                    .clip(RoundedCornerShape(50))
                                    .background(EmeraldPrimary)
                            )
                        }
                    }
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(15.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant)
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                listOf("all" to "All", "credit" to "Credits", "debit" to "Debits").forEach { (key, label) ->
                    val selected = selectedType == key
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(11.dp))
                            .background(if (selected) MaterialTheme.colorScheme.surface else Color.Transparent)
                            .clickable { selectedType = key }
                            .padding(vertical = 9.dp),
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

            if (bankFilterId != null) {
                Spacer(Modifier.height(8.dp))
                FilterChip(
                    selected = true,
                    onClick = { bankFilterId = null },
                    label = { Text("Filtered by Bank • Tap to Clear") }
                )
            }

            OutlinedTextField(
                value = search,
                onValueChange = { search = it },
                placeholder = { Text("Search merchant, bank, UPI ref...") },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                trailingIcon = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (search.isNotBlank()) {
                            IconButton(onClick = {
                                search = ""
                                load()
                            }) {
                                Icon(Icons.Filled.Close, contentDescription = "Clear", modifier = Modifier.size(18.dp))
                            }
                        }
                        TextButton(onClick = { load() }) { Text("Go", fontWeight = FontWeight.Bold) }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp)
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
                    contentPadding = PaddingValues(bottom = 120.dp)
                ) {
                    grouped.forEach { (dateLabel, dayItems) ->
                        val dayNet = dayItems.sumOf { if (it.type == "credit") it.amount else -it.amount }
                        item(key = "hdr_$dateLabel") {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 8.dp, bottom = 2.dp, start = 4.dp, end = 4.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${dateLabel.uppercase()} • ${dayItems.size}",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = "${if (dayNet >= 0) "+" else "-"}${formatInr(kotlin.math.abs(dayNet))}",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = if (dayNet >= 0) CreditGreenBright else DebitRedBright
                                )
                            }
                        }
                        items(dayItems, key = { it.id }) { tx ->
                            TransactionFeedRow(
                                tx = tx,
                                onClick = { onOpenDetail(tx.id) }
                            )
                        }
                    }
                }
            }
        }

        FloatingActionButton(
            onClick = { showAddSheet = true },
            shape = RoundedCornerShape(18.dp),
            containerColor = MaterialTheme.colorScheme.primary,
            contentColor = MaterialTheme.colorScheme.onPrimary,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .navigationBarsPadding()
                .padding(end = 18.dp, bottom = 92.dp)
        ) {
            Icon(Icons.Filled.Add, contentDescription = "Add Transaction")
        }
    }

    if (showAddSheet) {
        AddTransactionSheet(
            banks = banks,
            categories = categories,
            onDismiss = { showAddSheet = false },
            onSave = { req ->
                scope.launch {
                    try {
                        ApiClient.getService(sessionManager).createTransaction(req)
                        showAddSheet = false
                        onShowToast("Transaction added", ToastType.SUCCESS)
                        load(silent = true)
                    } catch (e: Exception) {
                        onShowToast(e.message ?: "Failed to save transaction", ToastType.ERROR)
                    }
                }
            }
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AddTransactionSheet(
    banks: List<BankAccountDto>,
    categories: List<CategoryDto>,
    onDismiss: () -> Unit,
    onSave: (CreateTransactionRequest) -> Unit
) {
    var type by remember { mutableStateOf("debit") }
    var amount by remember { mutableStateOf("") }
    var selectedBankId by remember { mutableStateOf(banks.firstOrNull()?.id) }
    var bankName by remember { mutableStateOf(banks.firstOrNull()?.bankName ?: "") }
    var counterparty by remember { mutableStateOf("") }
    var upiRef by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("Record Transaction", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = type == "debit", onClick = { type = "debit" }, label = { Text("Debit (Paid)") })
                FilterChip(selected = type == "credit", onClick = { type = "credit" }, label = { Text("Credit (Received)") })
            }

            OutlinedTextField(
                value = amount,
                onValueChange = { amount = it },
                label = { Text("Amount (INR)") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )

            if (banks.isNotEmpty()) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(banks) { b ->
                        FilterChip(
                            selected = selectedBankId == b.id,
                            onClick = {
                                selectedBankId = b.id
                                bankName = b.bankName
                            },
                            label = { Text("${b.bankName} ${b.accountNumberMasked}") }
                        )
                    }
                }
            }

            OutlinedTextField(
                value = bankName,
                onValueChange = { bankName = it },
                label = { Text("Bank Name") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedTextField(
                value = counterparty,
                onValueChange = { counterparty = it },
                label = { Text("Counterparty / Merchant") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedTextField(
                value = upiRef,
                onValueChange = { upiRef = it },
                label = { Text("UPI Reference (optional)") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedTextField(
                value = description,
                onValueChange = { description = it },
                label = { Text("Notes") },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )

            if (categories.isNotEmpty()) {
                Text(
                    "Category is auto-detected from merchant & notes.",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Button(
                onClick = {
                    val amt = amount.toDoubleOrNull() ?: return@Button
                    if (amt <= 0) return@Button
                    onSave(
                        CreateTransactionRequest(
                            type = type,
                            amount = amt,
                            bankAccountId = selectedBankId ?: banks.firstOrNull { it.bankName.equals(bankName, ignoreCase = true) }?.id,
                            bankName = bankName,
                            counterparty = counterparty,
                            upiReference = upiRef,
                            description = description
                        )
                    )
                },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                Text("Save Transaction", fontWeight = FontWeight.Bold)
            }
        }
    }
}
