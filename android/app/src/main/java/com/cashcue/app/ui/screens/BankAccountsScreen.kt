package com.cashcue.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.BankAccountDto
import com.cashcue.app.data.model.CreateBankRequest
import com.cashcue.app.data.model.TrackingToggleRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.CreditGreen
import com.cashcue.app.ui.theme.DebitRed
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BankAccountsScreen(
    sessionManager: SessionManager,
    onViewBankTransactions: (Int) -> Unit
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
            TopAppBar(title = { Text("Bank Accounts", fontWeight = FontWeight.Bold) })
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { showAddDialog = true }) {
                Icon(Icons.Filled.Add, contentDescription = "Add Bank")
            }
        }
    ) { padding ->
        if (loading) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
        } else if (banks.isEmpty()) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                Text("No bank accounts added yet.")
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(banks) { bank ->
                    Card(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(bank.bankName, fontWeight = FontWeight.Bold)
                                    Text(
                                        "${bank.accountNumberMasked} • ${bank.accountType}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                IconButton(onClick = {
                                    scope.launch {
                                        try {
                                            ApiClient.getService(sessionManager).deleteBank(bank.id)
                                            load()
                                        } catch (_: Exception) {}
                                    }
                                }) {
                                    Icon(Icons.Filled.Delete, contentDescription = "Delete")
                                }
                            }

                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text("Credits: ${formatInr(bank.totalCredit)}", color = CreditGreen, style = MaterialTheme.typography.bodySmall)
                                Text("Debits: ${formatInr(bank.totalDebit)}", color = DebitRed, style = MaterialTheme.typography.bodySmall)
                                Text("Txns: ${bank.transactionCount}", style = MaterialTheme.typography.bodySmall)
                            }

                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Notification Tracking")
                                Switch(
                                    checked = bank.trackingEnabled,
                                    onCheckedChange = { enabled ->
                                        scope.launch {
                                            try {
                                                ApiClient.getService(sessionManager)
                                                    .toggleBankTracking(bank.id, TrackingToggleRequest(enabled))
                                                load()
                                            } catch (_: Exception) {}
                                        }
                                    }
                                )
                            }

                            OutlinedButton(
                                onClick = { onViewBankTransactions(bank.id) },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("View Bank Transactions")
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
            title = { Text("Add Bank Account") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = bankName, onValueChange = { bankName = it }, label = { Text("Bank Name") }, singleLine = true)
                    OutlinedTextField(value = masked, onValueChange = { masked = it }, label = { Text("Account Number (e.g. XXXX1234)") }, singleLine = true)
                    OutlinedTextField(value = accountType, onValueChange = { accountType = it }, label = { Text("Account Type") }, singleLine = true)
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
                            load()
                        } catch (_: Exception) {}
                    }
                }) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) { Text("Cancel") }
            }
        )
    }
}
