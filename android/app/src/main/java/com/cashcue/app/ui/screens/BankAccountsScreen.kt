package com.cashcue.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.BankAccountDto
import com.cashcue.app.data.model.CreateBankRequest
import com.cashcue.app.data.model.TrackingToggleRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.components.EmptyStateCard
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.DebitRedBright
import com.cashcue.app.ui.theme.bankCardGradient
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BankAccountsScreen(
    sessionManager: SessionManager,
    onViewBankTransactions: (Int) -> Unit,
    onShowToast: (String, ToastType) -> Unit = { _, _ -> }
) {
    val scope = rememberCoroutineScope()
    var banks by remember { mutableStateOf<List<BankAccountDto>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var showAddDialog by remember { mutableStateOf(false) }

    fun load() {
        scope.launch {
            loading = true
            try {
                banks = ApiClient.getService(sessionManager).listBanks().banks
            } catch (_: Exception) {
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    Scaffold(
        topBar = {
            TopAppBar(title = { Text("Bank Accounts", fontWeight = FontWeight.ExtraBold) })
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showAddDialog = true },
                shape = RoundedCornerShape(16.dp),
                containerColor = MaterialTheme.colorScheme.primary
            ) {
                Icon(Icons.Filled.Add, contentDescription = "Add Bank")
            }
        }
    ) { padding ->
        if (loading) {
            Box(Modifier.fillMaxSize().padding(padding).padding(16.dp)) {
                ListSkeleton(count = 3)
            }
        } else if (banks.isEmpty()) {
            Box(Modifier.fillMaxSize().padding(padding).padding(16.dp), contentAlignment = Alignment.Center) {
                EmptyStateCard(
                    icon = Icons.Filled.AccountBalance,
                    title = "No bank accounts yet",
                    subtitle = "Tap + to add a bank account or wait for an incoming bank notification."
                )
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                items(banks) { bank ->
                    Card(
                        shape = RoundedCornerShape(20.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(bankCardGradient(bank.bankName))
                                    .padding(16.dp)
                            ) {
                                Column {
                                    Row(
                                        Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            bank.accountType.uppercase(),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = Color.White.copy(alpha = 0.78f),
                                            fontWeight = FontWeight.Bold
                                        )
                                        IconButton(
                                            onClick = {
                                                scope.launch {
                                                    try {
                                                        ApiClient.getService(sessionManager).deleteBank(bank.id)
                                                        onShowToast("Removed ${bank.bankName}", ToastType.SUCCESS)
                                                        load()
                                                    } catch (e: Exception) {
                                                        onShowToast(e.message ?: "Delete failed", ToastType.ERROR)
                                                    }
                                                }
                                            },
                                            modifier = Modifier.size(30.dp)
                                        ) {
                                            Icon(Icons.Filled.Delete, contentDescription = "Delete", tint = Color.White)
                                        }
                                    }
                                    Spacer(Modifier.height(10.dp))
                                    Text(
                                        bank.bankName,
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = Color.White
                                    )
                                    Spacer(Modifier.height(4.dp))
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Icon(Icons.Filled.CreditCard, contentDescription = null, tint = Color.White.copy(alpha = 0.85f), modifier = Modifier.size(16.dp))
                                        Text(
                                            bank.accountNumberMasked,
                                            color = Color.White.copy(alpha = 0.92f),
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                }
                            }

                            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                                Column {
                                    Text("Credits", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Text(formatInr(bank.totalCredit), color = CreditGreenBright, fontWeight = FontWeight.Bold)
                                }
                                Column {
                                    Text("Debits", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Text(formatInr(bank.totalDebit), color = DebitRedBright, fontWeight = FontWeight.Bold)
                                }
                                Column(horizontalAlignment = Alignment.End) {
                                    Text("Txns", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Text("${bank.transactionCount}", fontWeight = FontWeight.Bold)
                                }
                            }

                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                StatusPill(
                                    text = if (bank.trackingEnabled) "Tracking: Active" else "Tracking: Paused",
                                    containerColor = if (bank.trackingEnabled) CreditGreenBright.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant,
                                    contentColor = if (bank.trackingEnabled) CreditGreenBright else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Switch(
                                    checked = bank.trackingEnabled,
                                    onCheckedChange = { enabled ->
                                        scope.launch {
                                            try {
                                                ApiClient.getService(sessionManager)
                                                    .toggleBankTracking(bank.id, TrackingToggleRequest(enabled))
                                                onShowToast(
                                                    "Tracking ${if (enabled) "enabled" else "paused"} for ${bank.bankName}",
                                                    ToastType.INFO
                                                )
                                                load()
                                            } catch (_: Exception) {}
                                        }
                                    }
                                )
                            }

                            OutlinedButton(
                                onClick = { onViewBankTransactions(bank.id) },
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("View Bank Transactions", fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAddDialog) {
        var bankName by remember { mutableStateOf("") }
        var masked by remember { mutableStateOf("") }
        var accountType by remember { mutableStateOf("Savings") }

        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("Add Bank Account", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = bankName, onValueChange = { bankName = it }, label = { Text("Bank Name") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                    OutlinedTextField(value = masked, onValueChange = { masked = it }, label = { Text("Account Number (e.g. XXXX6272)") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                    OutlinedTextField(value = accountType, onValueChange = { accountType = it }, label = { Text("Account Type") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                }
            },
            confirmButton = {
                Button(onClick = {
                    if (bankName.isBlank()) return@Button
                    scope.launch {
                        try {
                            ApiClient.getService(sessionManager).createBank(
                                CreateBankRequest(bankName.trim(), masked.trim(), accountType.trim(), true)
                            )
                            showAddDialog = false
                            onShowToast("Bank account added", ToastType.SUCCESS)
                            load()
                        } catch (e: Exception) {
                            onShowToast(e.message ?: "Failed to add bank", ToastType.ERROR)
                        }
                    }
                }) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) { Text("Cancel") }
            }
        )
    }
}
