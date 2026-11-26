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
import com.cashcue.app.data.model.BankRequest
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
    var error by remember { mutableStateOf<String?>(null) }
    var showAddDialog by remember { mutableStateOf(false) }

    fun load() {
        scope.launch {
            loading = true
            error = null
            try {
                banks = ApiClient.create(sessionManager).listBanks().banks
            } catch (e: Exception) {
                error = e.message ?: "Failed to load banks"
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    Scaffold(
        topBar = { TopAppBar(title = { Text("Bank Accounts") }) },
        floatingActionButton = {
            FloatingActionButton(onClick = { showAddDialog = true }) {
                Icon(Icons.Default.Add, contentDescription = "Add Bank")
            }
        }
    ) { padding ->
        if (loading) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
            return@Scaffold
        }

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            error?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
            if (banks.isEmpty()) {
                item {
                    Text(
                        "No bank accounts added yet.",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(top = 16.dp)
                    )
                }
            }
            items(banks) { bank ->
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(bank.bankName, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text(
                                    "${bank.accountNumberMasked} • ${bank.accountType}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            IconButton(onClick = {
                                scope.launch {
                                    try {
                                        ApiClient.create(sessionManager).deleteBank(bank.id)
                                        load()
                                    } catch (e: Exception) {
                                        error = e.message
                                    }
                                }
                            }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete Bank")
                            }
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Credit: ${formatInr(bank.totalCredit)}", color = CreditGreen, style = MaterialTheme.typography.bodySmall)
                            Text("Debit: ${formatInr(bank.totalDebit)}", color = DebitRed, style = MaterialTheme.typography.bodySmall)
                            Text("${bank.transactionCount} txns", style = MaterialTheme.typography.bodySmall)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Notification Tracking", style = MaterialTheme.typography.bodyMedium)
                            Switch(
                                checked = bank.trackingEnabled,
                                onCheckedChange = { enabled ->
                                    scope.launch {
                                        try {
                                            ApiClient.create(sessionManager).toggleBankTracking(
                                                bank.id,
                                                TrackingToggleRequest(enabled)
                                            )
                                            load()
                                        } catch (e: Exception) {
                                            error = e.message
                                        }
                                    }
                                }
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        OutlinedButton(
                            onClick = { onViewBankTransactions(bank.id) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("View Bank Transactions")
                        }
                    }
                }
            }
            item { Spacer(modifier = Modifier.height(72.dp)) }
        }
    }

    if (showAddDialog) {
        var bankName by remember { mutableStateOf("") }
        var maskedAcc by remember { mutableStateOf("") }
        var accountType by remember { mutableStateOf("Savings") }

        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("Add Bank Account") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = bankName, onValueChange = { bankName = it }, label = { Text("Bank Name") })
                    OutlinedTextField(value = maskedAcc, onValueChange = { maskedAcc = it }, label = { Text("Account Number (e.g. XXXX1234)") })
                    OutlinedTextField(value = accountType, onValueChange = { accountType = it }, label = { Text("Account Type (Savings/Current)") })
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        scope.launch {
                            try {
                                ApiClient.create(sessionManager).createBank(
                                    BankRequest(bankName.trim(), maskedAcc.trim(), accountType.trim(), true)
                                )
                                showAddDialog = false
                                load()
                            } catch (e: Exception) {
                                error = e.message
                            }
                        }
                    },
                    enabled = bankName.isNotBlank() && maskedAcc.isNotBlank()
                ) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) { Text("Cancel") }
            }
        )
    }
}
