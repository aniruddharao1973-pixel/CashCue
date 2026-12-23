package com.cashcue.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.CategoryDto
import com.cashcue.app.data.model.TransactionDto
import com.cashcue.app.data.model.UpdateTransactionRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.components.parseHexColor
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.shortDate
import com.cashcue.app.ui.theme.CreditHeroGradient
import com.cashcue.app.ui.theme.DebitHeroGradient
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TransactionDetailScreen(
    sessionManager: SessionManager,
    transactionId: Int,
    onBack: () -> Unit,
    onShowToast: (String, ToastType) -> Unit = { _, _ -> }
) {
    val scope = rememberCoroutineScope()
    val clipboardManager = LocalClipboardManager.current
    var tx by remember { mutableStateOf<TransactionDto?>(null) }
    var categories by remember { mutableStateOf<List<CategoryDto>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var showEditSheet by remember { mutableStateOf(false) }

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
                title = { Text("Digital Receipt", fontWeight = FontWeight.ExtraBold) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    if (tx != null) {
                        IconButton(onClick = { showEditSheet = true }) {
                            Icon(Icons.Filled.Edit, contentDescription = "Edit")
                        }
                        IconButton(
                            onClick = {
                                scope.launch {
                                    try {
                                        ApiClient.getService(sessionManager).deleteTransaction(transactionId)
                                        onShowToast("Transaction deleted", ToastType.SUCCESS)
                                        onBack()
                                    } catch (e: Exception) {
                                        onShowToast(e.message ?: "Delete failed", ToastType.ERROR)
                                    }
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
        if (loading) {
            Box(Modifier.fillMaxSize().padding(padding).padding(16.dp)) {
                ListSkeleton(count = 3)
            }
            return@Scaffold
        }
        if (tx == null) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                Text("Transaction not found")
            }
            return@Scaffold
        }

        val item = tx!!
        val isCredit = item.type == "credit"
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(if (isCredit) CreditHeroGradient else DebitHeroGradient)
                    .padding(22.dp)
            ) {
                Column {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        StatusPill(
                            text = if (isCredit) "CREDIT • RECEIVED" else "DEBIT • PAID",
                            containerColor = Color.White.copy(alpha = 0.2f),
                            contentColor = Color.White
                        )
                        StatusPill(
                            text = if (item.source == "notification") "AUTO SYNCED" else "MANUAL",
                            containerColor = Color.Black.copy(alpha = 0.22f),
                            contentColor = Color.White
                        )
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(
                        text = "${if (isCredit) "+" else "-"}${formatInr(item.amount)}",
                        style = MaterialTheme.typography.headlineLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = item.counterparty.ifBlank { item.bankName },
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.titleMedium
                    )
                    Text(
                        text = shortDate(item.transactionDate),
                        color = Color.White.copy(alpha = 0.82f),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }

            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    DetailRow("Bank Name", item.bankName)
                    Divider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    DetailRow("Account Number", item.accountNumberMasked.ifBlank { "N/A" })
                    Divider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    DetailRow("Counterparty", item.counterparty.ifBlank { "N/A" })
                    Divider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    DetailRow("Category", item.categoryName)
                    Divider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("UPI Reference", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(item.upiReference.ifBlank { "N/A" }, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                            if (item.upiReference.isNotBlank()) {
                                IconButton(
                                    onClick = {
                                        clipboardManager.setText(AnnotatedString(item.upiReference))
                                        onShowToast("UPI Reference copied", ToastType.SUCCESS)
                                    },
                                    modifier = Modifier.size(26.dp)
                                ) {
                                    Icon(Icons.Filled.ContentCopy, contentDescription = "Copy UTR", modifier = Modifier.size(15.dp))
                                }
                            }
                        }
                    }
                    Divider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    DetailRow("Payment App", item.paymentApp.ifBlank { "Manual" })
                    Divider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    DetailRow("Notes", item.description.ifBlank { "-" })
                }
            }

            if (categories.isNotEmpty()) {
                Text("Quick Category Change", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(categories) { cat ->
                        val catColor = parseHexColor(cat.color, MaterialTheme.colorScheme.primary)
                        FilterChip(
                            selected = item.categoryId == cat.id,
                            onClick = {
                                scope.launch {
                                    try {
                                        tx = ApiClient.getService(sessionManager)
                                            .updateTransaction(item.id, UpdateTransactionRequest(categoryId = cat.id))
                                            .transaction
                                        onShowToast("Category updated to ${cat.name}", ToastType.SUCCESS)
                                    } catch (e: Exception) {
                                        onShowToast(e.message ?: "Update failed", ToastType.ERROR)
                                    }
                                }
                            },
                            label = { Text(cat.name, color = if (item.categoryId == cat.id) catColor else MaterialTheme.colorScheme.onSurface) }
                        )
                    }
                }
            }

            if (item.rawNotification.isNotBlank()) {
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(Modifier.padding(16.dp)) {
                        Text("Original Notification Payload", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelLarge)
                        Spacer(Modifier.height(6.dp))
                        Text(item.rawNotification, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }

    if (showEditSheet && tx != null) {
        val current = tx!!
        var amount by remember { mutableStateOf(current.amount.toString()) }
        var counterparty by remember { mutableStateOf(current.counterparty) }
        var description by remember { mutableStateOf(current.description) }
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

        ModalBottomSheet(
            onDismissRequest = { showEditSheet = false },
            sheetState = sheetState,
            containerColor = MaterialTheme.colorScheme.surface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("Edit Receipt", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                OutlinedTextField(
                    value = amount,
                    onValueChange = { amount = it },
                    label = { Text("Amount (INR)") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = counterparty,
                    onValueChange = { counterparty = it },
                    label = { Text("Counterparty") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = { Text("Description") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = {
                        val amt = amount.toDoubleOrNull() ?: return@Button
                        scope.launch {
                            try {
                                tx = ApiClient.getService(sessionManager).updateTransaction(
                                    current.id,
                                    UpdateTransactionRequest(amount = amt, counterparty = counterparty, description = description)
                                ).transaction
                                showEditSheet = false
                                onShowToast("Transaction updated", ToastType.SUCCESS)
                            } catch (e: Exception) {
                                onShowToast(e.message ?: "Update failed", ToastType.ERROR)
                            }
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(52.dp)
                ) {
                    Text("Save Changes", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun DetailRow(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
        Text(value, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
    }
}
