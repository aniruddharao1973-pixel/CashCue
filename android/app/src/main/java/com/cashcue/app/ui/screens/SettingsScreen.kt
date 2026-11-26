package com.cashcue.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Backup
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Security
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.PinUpdateRequest
import com.cashcue.app.data.model.PreferencesUpdateRequest
import com.cashcue.app.data.model.ProfileUpdateRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.PrimaryIndigoBright
import com.cashcue.app.ui.theme.WarningAmber
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    sessionManager: SessionManager,
    darkTheme: Boolean,
    onToggleTheme: (Boolean) -> Unit,
    onLogout: () -> Unit,
    onShowToast: (String, ToastType) -> Unit = { _, _ -> }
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
                title = { Text("Settings & Security", fontWeight = FontWeight.ExtraBold) },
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
            SectionCard(title = "User Profile", icon = Icons.Filled.Person) {
                Text("Email: $email", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text("Full Name") }, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("Phone") }, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = {
                        scope.launch {
                            try {
                                ApiClient.getService(sessionManager).updateProfile(ProfileUpdateRequest(fullName, phone))
                                onShowToast("Profile updated", ToastType.SUCCESS)
                            } catch (e: Exception) {
                                onShowToast(e.message ?: "Update failed", ToastType.ERROR)
                            }
                        }
                    },
                    shape = RoundedCornerShape(12.dp)
                ) { Text("Save Profile") }
            }

            SectionCard(title = "Notification Access", icon = Icons.Filled.Notifications) {
                StatusPill(
                    text = if (notifPermissionGranted) {
                        if (listenerBound) "Active • Listener Bound" else "Permission Granted • Tap Refresh"
                    } else {
                        "Permission Not Granted"
                    },
                    containerColor = if (notifPermissionGranted) CreditGreenBright.copy(alpha = 0.14f) else WarningAmber.copy(alpha = 0.15f),
                    contentColor = if (notifPermissionGranted) CreditGreenBright else WarningAmber
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                        .padding(10.dp)
                ) {
                    Text(
                        "Last event: $lastNotifLog",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (!notifPermissionGranted) {
                    Text(
                        "Android 13+ tip: If blocked with 'App was denied access', tap App Info below -> Allow restricted settings, then enable Notification Access.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { BankNotificationListenerService.openNotificationAccessSettings(context) },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    ) { Text("Notification Access") }
                    OutlinedButton(
                        onClick = {
                            notifPermissionGranted = BankNotificationListenerService.isNotificationServiceEnabled(context)
                            if (notifPermissionGranted) {
                                BankNotificationListenerService.requestServiceRebind(context)
                            }
                            listenerBound = sessionManager.listenerConnected
                            lastNotifLog = sessionManager.lastNotificationLog
                            onShowToast(
                                if (notifPermissionGranted) "Notification listener active" else "Permission still disabled",
                                if (notifPermissionGranted) ToastType.SUCCESS else ToastType.INFO
                            )
                            scope.launch {
                                try {
                                    ApiClient.getService(sessionManager).updatePreferences(
                                        PreferencesUpdateRequest(notificationAccessEnabled = notifPermissionGranted)
                                    )
                                } catch (_: Exception) {}
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    ) { Text("Refresh Status") }
                }
                OutlinedButton(
                    onClick = { BankNotificationListenerService.openAppInfoSettings(context) },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) { Text("App Info (Allow Restricted Settings)") }
            }

            SectionCard(title = "Security (PIN & Biometric)", icon = Icons.Filled.Security) {
                OutlinedTextField(
                    value = pinInput,
                    onValueChange = { pinInput = it.filter(Char::isDigit).take(6) },
                    label = { Text(if (pinEnabled) "New 4-6 Digit PIN" else "Enable 4-6 Digit PIN") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            if (pinInput.length < 4) return@Button
                            scope.launch {
                                try {
                                    ApiClient.getService(sessionManager).updatePin(PinUpdateRequest(true, pinInput))
                                    pinEnabled = true
                                    sessionManager.pinEnabled = true
                                    pinInput = ""
                                    onShowToast("App PIN enabled", ToastType.SUCCESS)
                                } catch (e: Exception) {
                                    onShowToast(e.message ?: "Failed to set PIN", ToastType.ERROR)
                                }
                            }
                        },
                        shape = RoundedCornerShape(12.dp)
                    ) { Text("Save PIN") }
                    if (pinEnabled) {
                        OutlinedButton(
                            onClick = {
                                scope.launch {
                                    try {
                                        ApiClient.getService(sessionManager).updatePin(PinUpdateRequest(false))
                                        pinEnabled = false
                                        sessionManager.pinEnabled = false
                                        onShowToast("App PIN disabled", ToastType.INFO)
                                    } catch (_: Exception) {}
                                }
                            },
                            shape = RoundedCornerShape(12.dp)
                        ) { Text("Disable PIN") }
                    }
                }

                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Biometric Unlock", fontWeight = FontWeight.Medium)
                    Switch(
                        checked = biometricEnabled,
                        onCheckedChange = { enabled ->
                            biometricEnabled = enabled
                            sessionManager.biometricEnabled = enabled
                            onShowToast(
                                "Biometric unlock ${if (enabled) "enabled" else "disabled"}",
                                ToastType.INFO
                            )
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

            SectionCard(title = "Appearance & Currency", icon = Icons.Filled.Palette) {
                Text("Currency: INR (₹)", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Dark Theme", fontWeight = FontWeight.Medium)
                    Switch(
                        checked = darkTheme,
                        onCheckedChange = { isDark ->
                            onToggleTheme(isDark)
                            onShowToast("Switched to ${if (isDark) "dark" else "light"} theme", ToastType.INFO)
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

            SectionCard(title = "Backend & Backup", icon = Icons.Filled.Backup) {
                OutlinedTextField(
                    value = serverUrl,
                    onValueChange = { serverUrl = it },
                    label = { Text("Backend API URL") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            sessionManager.baseUrl = serverUrl
                            ApiClient.reset()
                            onShowToast("Backend URL updated", ToastType.SUCCESS)
                        },
                        shape = RoundedCornerShape(12.dp)
                    ) { Text("Save URL") }

                    OutlinedButton(
                        onClick = {
                            scope.launch {
                                try {
                                    val json = ApiClient.getService(sessionManager).exportBackup().toString()
                                    val share = Intent(Intent.ACTION_SEND).apply {
                                        type = "application/json"
                                        putExtra(Intent.EXTRA_SUBJECT, "CashCue Backup")
                                        putExtra(Intent.EXTRA_TEXT, json)
                                    }
                                    onShowToast("Backup JSON ready", ToastType.SUCCESS)
                                    context.startActivity(Intent.createChooser(share, "Share Backup JSON"))
                                } catch (e: Exception) {
                                    onShowToast(e.message ?: "Backup failed", ToastType.ERROR)
                                }
                            }
                        },
                        shape = RoundedCornerShape(12.dp)
                    ) { Text("Export Backup") }
                }
            }
        }
    }
}

@Composable
private fun SectionCard(
    title: String,
    icon: ImageVector,
    content: @Composable ColumnScope.() -> Unit
) {
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(PrimaryIndigoBright.copy(alpha = 0.14f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, contentDescription = null, tint = PrimaryIndigoBright, modifier = Modifier.size(18.dp))
                }
                Text(title, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
            }
            content()
        }
    }
}
