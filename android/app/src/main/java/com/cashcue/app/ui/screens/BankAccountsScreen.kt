package com.cashcue.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.LiveSyncBus
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.BankAccountDto
import com.cashcue.app.data.model.CreateBankRequest
import com.cashcue.app.data.model.TrackingToggleRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.components.EmptyStateCard
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.PhysicalBankCard
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.DebitRedBright
import com.cashcue.app.ui.theme.EmeraldPrimary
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
    var showAddSheet by remember { mutableStateOf(false) }

    fun load(silent: Boolean = false) {
        scope.launch {
            if (!silent && banks.isEmpty()) loading = true
            try {
                banks = ApiClient.getService(sessionManager).listBanks().banks
            } catch (_: Exception) {
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    LaunchedEffect(Unit) {
        LiveSyncBus.events.collect {
            load(silent = true)
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
    ) {
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Bank Wallets", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
                StatusPill(
                    text = "${banks.count { it.trackingEnabled }} Active",
                    containerColor = CreditGreenBright.copy(alpha = 0.14f),
                    contentColor = CreditGreenBright
                )
            }

            if (loading) {
                ListSkeleton(count = 3)
            } else if (banks.isEmpty()) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    EmptyStateCard(
                        icon = Icons.Filled.AccountBalance,
                        title = "No bank accounts yet",
                        subtitle = "Tap + to add a bank account or wait for an incoming bank notification."
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = 120.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(banks, key = { it.id }) { bank ->
                        val totalFlow = (bank.totalCredit + bank.totalDebit).coerceAtLeast(1.0)
                        val inFrac = if (bank.totalCredit + bank.totalDebit > 0) {
                            (bank.totalCredit / totalFlow).toFloat().coerceIn(0f, 1f)
                        } else 0.5f

                        Card(
                            shape = RoundedCornerShape(22.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                PhysicalBankCard(
                                    bank = bank,
                                    onDelete = {
                                        scope.launch {
                                            try {
                                                ApiClient.getService(sessionManager).deleteBank(bank.id)
                                                onShowToast("Removed ${bank.bankName}", ToastType.SUCCESS)
                                                load()
                                            } catch (e: Exception) {
                                                onShowToast(e.message ?: "Delete failed", ToastType.ERROR)
                                            }
                                        }
                                    }
                                )

                                Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Column {
                                        Text("Inflow", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        Text(formatInr(bank.totalCredit), color = CreditGreenBright, fontWeight = FontWeight.Bold)
                                    }
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Text("Txns", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        Text("${bank.transactionCount}", fontWeight = FontWeight.Bold)
                                    }
                                    Column(horizontalAlignment = Alignment.End) {
                                        Text("Outflow", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        Text(formatInr(bank.totalDebit), color = DebitRedBright, fontWeight = FontWeight.Bold)
                                    }
                                }

                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(6.dp)
                                        .clip(RoundedCornerShape(50))
                                        .background(DebitRedBright)
                                ) {
                                    if (inFrac > 0f) {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth(inFrac)
                                                .fillMaxHeight()
                                                .clip(RoundedCornerShape(50))
                                                .background(EmeraldPrimary)
                                        )
                                    }
                                }

                                Row(
                                    Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column {
                                        Text("Notification Auto-Sync", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                                        Text(
                                            if (bank.trackingEnabled) "Capturing alerts for this account" else "Paused",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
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
                                    shape = RoundedCornerShape(13.dp),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text("View Bank Ledger", fontWeight = FontWeight.Bold)
                                }
                            }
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
            Icon(Icons.Filled.Add, contentDescription = "Add Bank")
        }
    }

    if (showAddSheet) {
        var bankName by remember { mutableStateOf("") }
        var masked by remember { mutableStateOf("") }
        var accountType by remember { mutableStateOf("Savings") }
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

        ModalBottomSheet(
            onDismissRequest = { showAddSheet = false },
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
                Text("Link Bank Account", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                OutlinedTextField(
                    value = bankName,
                    onValueChange = { bankName = it },
                    label = { Text("Bank Name") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = masked,
                    onValueChange = { masked = it },
                    label = { Text("Masked Account (e.g. XXXX6272)") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(listOf("Savings", "Current", "Credit Card", "Wallet")) { t ->
                        FilterChip(
                            selected = accountType == t,
                            onClick = { accountType = t },
                            label = { Text(t) }
                        )
                    }
                }
                Button(
                    onClick = {
                        if (bankName.isBlank()) return@Button
                        scope.launch {
                            try {
                                ApiClient.getService(sessionManager).createBank(
                                    CreateBankRequest(bankName.trim(), masked.trim(), accountType, true)
                                )
                                showAddSheet = false
                                onShowToast("Bank account added", ToastType.SUCCESS)
                                load()
                            } catch (e: Exception) {
                                onShowToast(e.message ?: "Failed to add bank", ToastType.ERROR)
                            }
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(52.dp)
                ) {
                    Text("Save Bank Account", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
