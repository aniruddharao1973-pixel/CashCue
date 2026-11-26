package com.cashcue.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.PinUpdateRequest
import com.cashcue.app.data.model.PreferencesUpdateRequest
import com.cashcue.app.data.model.ProfileUpdateRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    sessionManager: SessionManager,
    darkTheme: Boolean,
    onToggleTheme: (Boolean) -> Unit,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var pinEnabled by remember { mutableStateOf(sessionManager.pinEnabled) }
    var pinInput by remember { mutableStateOf("") }
    var biometricEnabled by remember { mutableStateOf(sessionManager.biometricEnabled) }
    var serverUrl by remember { mutableStateOf(sessionManager.baseUrl) }
    var notifPermissionGranted by remember {
        mutableStateOf(BankNotificationListenerService.isNotificationServiceEnabled(context))
    }
    var listenerBound by remember { mutableStateOf(sessionManager.listenerConnected) }
    var lastNotifLog by remember { mutableStateOf(sessionManager.lastNotificationLog) }
    var statusMessage by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        try {
            val s = ApiClient.getService(sessionManager).getSettings().settings
            fullName = s.fullName
            email = s.email
            phone = s.phone
            pinEnabled = s.pinEnabled
            biometricEnabled = s.biometricEnabled
            sessionManager.pinEnabled = s.pinEnabled
            sessionManager.biometricEnabled = s.biometricEnabled
        } catch (_: Exception) {}
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Settings & Security", fontWeight = FontWeight.Bold) },
                actions = {
                    IconButton(onClick = onLogout) {
                        Icon(Icons.Filled.Logout, contentDescription = "Sign Out")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (statusMessage != null) {
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)) {
                    Text(statusMessage!!, modifier = Modifier.padding(12.dp))
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("User Profile", fontWeight = FontWeight.Bold)
                    Text("Email: $email", style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text("Full Name") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("Phone") }, modifier = Modifier.fillMaxWidth())
                    Button(onClick = {
                        scope.launch {
                            try {
                                ApiClient.getService(sessionManager).updateProfile(ProfileUpdateRequest(fullName, phone))
                                statusMessage = "Profile updated"
                            } catch (e: Exception) {
                                statusMessage = e.message
                            }
                        }
                    }) { Text("Save Profile") }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Notification Access Permission", fontWeight = FontWeight.Bold)
                    Text(
                        if (notifPermissionGranted) {
                            if (listenerBound) "Active — Listener bound and monitoring bank notifications."
                            else "Permission granted — Tap Refresh Status or toggle access off/on if service is paused by battery saver."
                        } else {
                            "Not granted — Grant Notification Access so CashCue can detect bank alerts."
                        },
                        style = MaterialTheme.typography.bodySmall
                    )
                    Text(
                        "Last event: $lastNotifLog",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (!notifPermissionGranted) {
                        Text(
                            "Android 13+ tip: If blocked with 'App was denied access', tap App Info below -> 3 dots (or bottom) -> Allow restricted settings, then return and enable Notification Access.",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            BankNotificationListenerService.openNotificationAccessSettings(context)
                        }) { Text("Notification Access") }
                        OutlinedButton(onClick = {
                            notifPermissionGranted = BankNotificationListenerService.isNotificationServiceEnabled(context)
                            if (notifPermissionGranted) {
                                BankNotificationListenerService.requestServiceRebind(context)
                            }
                            listenerBound = sessionManager.listenerConnected
                            lastNotifLog = sessionManager.lastNotificationLog
                            scope.launch {
                                try {
                                    ApiClient.getService(sessionManager).updatePreferences(
                                        PreferencesUpdateRequest(notificationAccessEnabled = notifPermissionGranted)
                                    )
                                } catch (_: Exception) {}
                            }
                        }) { Text("Refresh Status") }
                    }
                    OutlinedButton(
                        onClick = {
                            BankNotificationListenerService.openAppInfoSettings(context)
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("App Info (Allow Restricted Settings)") }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Security (App PIN & Biometric)", fontWeight = FontWeight.Bold)
                    OutlinedTextField(
                        value = pinInput,
                        onValueChange = { pinInput = it.filter(Char::isDigit).take(6) },
                        label = { Text(if (pinEnabled) "New 4-6 Digit PIN" else "Enable 4-6 Digit PIN") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            if (pinInput.length < 4) return@Button
                            scope.launch {
                                try {
                                    ApiClient.getService(sessionManager).updatePin(PinUpdateRequest(true, pinInput))
                                    pinEnabled = true
                                    sessionManager.pinEnabled = true
                                    pinInput = ""
                                    statusMessage = "App PIN enabled"
                                } catch (e: Exception) {
                                    statusMessage = e.message
                                }
                            }
                        }) { Text("Save PIN") }
                        if (pinEnabled) {
                            OutlinedButton(onClick = {
                                scope.launch {
                                    try {
                                        ApiClient.getService(sessionManager).updatePin(PinUpdateRequest(false))
                                        pinEnabled = false
                                        sessionManager.pinEnabled = false
                                        statusMessage = "App PIN disabled"
                                    } catch (_: Exception) {}
                                }
                            }) { Text("Disable PIN") }
                        }
                    }

                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Biometric Unlock")
                        Switch(
                            checked = biometricEnabled,
                            onCheckedChange = { enabled ->
                                biometricEnabled = enabled
                                sessionManager.biometricEnabled = enabled
                                scope.launch {
                                    try {
                                        ApiClient.getService(sessionManager).updatePreferences(
                                            PreferencesUpdateRequest(biometricEnabled = enabled)
                                        )
                                    } catch (_: Exception) {}
                                }
                            }
                        )
                    }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Appearance & Currency", fontWeight = FontWeight.Bold)
                    Text("Currency: INR (₹)", style = MaterialTheme.typography.bodySmall)
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Dark Theme")
                        Switch(
                            checked = darkTheme,
                            onCheckedChange = { isDark ->
                                onToggleTheme(isDark)
                                scope.launch {
                                    try {
                                        ApiClient.getService(sessionManager).updatePreferences(
                                            PreferencesUpdateRequest(theme = if (isDark) "dark" else "light")
                                        )
                                    } catch (_: Exception) {}
                                }
                            }
                        )
                    }
                }
            }

            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Backend & Backup", fontWeight = FontWeight.Bold)
                    OutlinedTextField(
                        value = serverUrl,
                        onValueChange = { serverUrl = it },
                        label = { Text("Backend API URL") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            sessionManager.baseUrl = serverUrl
                            ApiClient.reset()
                            statusMessage = "Backend URL updated"
                        }) { Text("Save URL") }

                        OutlinedButton(onClick = {
                            scope.launch {
                                try {
                                    val json = ApiClient.getService(sessionManager).exportBackup().toString()
                                    val share = Intent(Intent.ACTION_SEND).apply {
                                        type = "application/json"
                                        putExtra(Intent.EXTRA_SUBJECT, "CashCue Backup")
                                        putExtra(Intent.EXTRA_TEXT, json)
                                    }
                                    context.startActivity(Intent.createChooser(share, "Share Backup JSON"))
                                } catch (e: Exception) {
                                    statusMessage = e.message
                                }
                            }
                        }) { Text("Export Backup") }
                    }
                }
            }
        }
    }
}
