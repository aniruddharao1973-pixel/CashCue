package com.cashcue.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.PinUpdateRequest
import com.cashcue.app.data.model.PreferencesUpdateRequest
import com.cashcue.app.data.model.ProfileUpdateRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.google.gson.JsonParser
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    activity: FragmentActivity,
    sessionManager: SessionManager,
    darkTheme: Boolean,
    onThemeChanged: (Boolean) -> Unit,
    onOpenCategories: () -> Unit,
    onLockNow: () -> Unit,
    onLogout: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var pinEnabled by remember { mutableStateOf(sessionManager.pinEnabled) }
    var biometricEnabled by remember { mutableStateOf(sessionManager.biometricEnabled) }
    var newPin by remember { mutableStateOf("") }
    var serverUrl by remember { mutableStateOf(sessionManager.baseUrl) }
    var restoreJson by remember { mutableStateOf("") }
    var notifPermissionGranted by remember {
        mutableStateOf(BankNotificationListenerService.isNotificationServiceEnabled(activity))
    }
    var statusMsg by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        notifPermissionGranted = BankNotificationListenerService.isNotificationServiceEnabled(activity)
        try {
            val s = ApiClient.create(sessionManager).getSettings().settings
            fullName = s.fullName
            email = s.email
            phone = s.phone
            pinEnabled = s.pinEnabled
            biometricEnabled = s.biometricEnabled
            sessionManager.pinEnabled = s.pinEnabled
            sessionManager.biometricEnabled = s.biometricEnabled
        } catch (_: Exception) {
        }
    }

    Scaffold(topBar = { TopAppBar(title = { Text("Settings & Security") }) }) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            statusMsg?.let { Text(it, color = MaterialTheme.colorScheme.primary) }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Notification Access Permission", style = MaterialTheme.typography.titleMedium)
                    Text(
                        if (notifPermissionGranted) "Active — CashCue is listening for bank debit/credit alerts."
                        else "Not granted — Enable Notification Access so CashCue can track payments automatically.",
                        style = MaterialTheme.typography.bodySmall
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            BankNotificationListenerService.openNotificationAccessSettings(activity)
                        }) {
                            Text(if (notifPermissionGranted) "Manage Permission" else "Grant Permission")
                        }
                        OutlinedButton(onClick = {
                            notifPermissionGranted = BankNotificationListenerService.isNotificationServiceEnabled(activity)
                            scope.launch {
                                try {
                                    ApiClient.create(sessionManager).updatePreferences(
                                        PreferencesUpdateRequest(notificationAccessEnabled = notifPermissionGranted)
                                    )
                                } catch (_: Exception) {
                                }
                            }
                        }) {
                            Text("Refresh Status")
                        }
                    }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("User Profile ($email)", style = MaterialTheme.typography.titleMedium)
                    OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text("Full Name") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("Phone") }, modifier = Modifier.fillMaxWidth())
                    Button(onClick = {
                        scope.launch {
                            try {
                                ApiClient.create(sessionManager).updateProfile(ProfileUpdateRequest(fullName, phone))
                                statusMsg = "Profile saved"
                            } catch (e: Exception) {
                                statusMsg = e.message
                            }
                        }
                    }) { Text("Save Profile") }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Security (App PIN & Biometric)", style = MaterialTheme.typography.titleMedium)
                    OutlinedTextField(
                        value = newPin,
                        onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) newPin = it },
                        label = { Text("4-6 Digit PIN (${if (pinEnabled) "Active" else "Off"})") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                scope.launch {
                                    try {
                                        ApiClient.create(sessionManager).updatePin(PinUpdateRequest(true, newPin))
                                        pinEnabled = true
                                        sessionManager.pinEnabled = true
                                        newPin = ""
                                        statusMsg = "App PIN enabled"
                                    } catch (e: Exception) {
                                        statusMsg = e.message
                                    }
                                }
                            },
                            enabled = newPin.length in 4..6
                        ) { Text("Set PIN") }

                        if (pinEnabled) {
                            OutlinedButton(onClick = onLockNow) { Text("Lock Now") }
                            TextButton(onClick = {
                                scope.launch {
                                    try {
                                        ApiClient.create(sessionManager).updatePin(PinUpdateRequest(false))
                                        pinEnabled = false
                                        sessionManager.pinEnabled = false
                                        statusMsg = "PIN disabled"
                                    } catch (e: Exception) {
                                        statusMsg = e.message
                                    }
                                }
                            }) { Text("Disable") }
                        }
                    }

                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Biometric Authentication")
                        Switch(
                            checked = biometricEnabled,
                            onCheckedChange = { enabled ->
                                biometricEnabled = enabled
                                sessionManager.biometricEnabled = enabled
                                scope.launch {
                                    try {
                                        ApiClient.create(sessionManager).updatePreferences(
                                            PreferencesUpdateRequest(biometricEnabled = enabled)
                                        )
                                    } catch (_: Exception) {
                                    }
                                }
                            }
                        )
                    }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Appearance & Currency (INR)", style = MaterialTheme.typography.titleMedium)
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Dark Theme")
                        Switch(
                            checked = darkTheme,
                            onCheckedChange = { isDark ->
                                onThemeChanged(isDark)
                                scope.launch {
                                    try {
                                        ApiClient.create(sessionManager).updatePreferences(
                                            PreferencesUpdateRequest(theme = if (isDark) "dark" else "light")
                                        )
                                    } catch (_: Exception) {
                                    }
                                }
                            }
                        )
                    }
                    OutlinedButton(onClick = onOpenCategories, modifier = Modifier.fillMaxWidth()) {
                        Text("Manage Categories")
                    }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Backup & Restore", style = MaterialTheme.typography.titleMedium)
                    Button(onClick = {
                        scope.launch {
                            try {
                                val json = ApiClient.create(sessionManager).exportBackup().toString()
                                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "application/json"
                                    putExtra(Intent.EXTRA_SUBJECT, "CashCue Backup JSON")
                                    putExtra(Intent.EXTRA_TEXT, json)
                                }
                                activity.startActivity(Intent.createChooser(sendIntent, "Save Backup JSON"))
                            } catch (e: Exception) {
                                statusMsg = e.message
                            }
                        }
                    }, modifier = Modifier.fillMaxWidth()) {
                        Text("Export Backup JSON")
                    }
                    OutlinedTextField(
                        value = restoreJson,
                        onValueChange = { restoreJson = it },
                        label = { Text("Paste Backup JSON to Restore") },
                        maxLines = 4,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedButton(
                        onClick = {
                            scope.launch {
                                try {
                                    val obj = JsonParser.parseString(restoreJson).asJsonObject
                                    val res = ApiClient.create(sessionManager).restoreBackup(obj)
                                    statusMsg = "Restored ${res.restoredTransactions} transactions"
                                    restoreJson = ""
                                } catch (e: Exception) {
                                    statusMsg = e.message ?: "Invalid JSON"
                                }
                            }
                        },
                        enabled = restoreJson.isNotBlank(),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Restore Backup")
                    }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Backend API URL", style = MaterialTheme.typography.titleMedium)
                    OutlinedTextField(
                        value = serverUrl,
                        onValueChange = { serverUrl = it },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(onClick = {
                        sessionManager.baseUrl = serverUrl
                        statusMsg = "Backend URL updated"
                    }) {
                        Text("Save URL")
                    }
                }
            }

            Button(
                onClick = onLogout,
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Sign Out")
            }
            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}
