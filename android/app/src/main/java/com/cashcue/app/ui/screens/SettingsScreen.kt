package com.cashcue.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Backup
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Security
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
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
import com.cashcue.app.ui.components.PinKeypad
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.CyanPulse
import com.cashcue.app.ui.theme.EmeraldPrimary
import com.cashcue.app.ui.theme.HeroObsidianGradient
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
    var biometricEnabled by remember { mutableStateOf(sessionManager.biometricEnabled) }
    var serverUrl by remember { mutableStateOf(sessionManager.baseUrl) }
    var notifPermissionGranted by remember {
        mutableStateOf(BankNotificationListenerService.isNotificationServiceEnabled(context))
    }
    var listenerBound by remember { mutableStateOf(sessionManager.listenerConnected) }
    var lastNotifLog by remember { mutableStateOf(sessionManager.lastNotificationLog) }
    var showPinSheet by remember { mutableStateOf(false) }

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

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp)
            .padding(bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 2.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Settings", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
            Surface(
                shape = CircleShape,
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.size(40.dp).clip(CircleShape).clickable(onClick = onLogout)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Logout, contentDescription = "Sign Out", modifier = Modifier.size(19.dp))
                }
            }
        }

        // Notification Listener Hero Card
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(HeroObsidianGradient)
                .padding(18.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(
                            if (notifPermissionGranted) Icons.Filled.NotificationsActive else Icons.Filled.Notifications,
                            contentDescription = null,
                            tint = if (notifPermissionGranted) EmeraldPrimary else WarningAmber
                        )
                        Text(
                            "Notification Engine",
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.titleMedium
                        )
                    }
                    StatusPill(
                        text = if (notifPermissionGranted) {
                            if (listenerBound) "BOUND LIVE" else "READY"
                        } else "SETUP NEEDED",
                        containerColor = if (notifPermissionGranted) EmeraldPrimary.copy(alpha = 0.22f) else WarningAmber.copy(alpha = 0.22f),
                        contentColor = if (notifPermissionGranted) Color(0xFF6EE7B7) else Color(0xFFFCD34D)
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color.White.copy(alpha = 0.08f))
                        .padding(10.dp)
                ) {
                    Text(
                        "Last event: $lastNotifLog",
                        style = MaterialTheme.typography.labelSmall,
                        color = Color.White.copy(alpha = 0.8f)
                    )
                }

                if (!notifPermissionGranted) {
                    Text(
                        "Android 13+ tip: If denied, tap App Info below -> Allow restricted settings, then enable Notification Access.",
                        style = MaterialTheme.typography.labelSmall,
                        color = Color.White.copy(alpha = 0.72f)
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { BankNotificationListenerService.openNotificationAccessSettings(context) },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    ) { Text("Access Settings", fontWeight = FontWeight.Bold) }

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
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.24f)),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                        modifier = Modifier.weight(1f)
                    ) { Text("Refresh Status", fontWeight = FontWeight.SemiBold) }
                }

                OutlinedButton(
                    onClick = { BankNotificationListenerService.openAppInfoSettings(context) },
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.24f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                    modifier = Modifier.fillMaxWidth()
                ) { Text("App Info (Allow Restricted Settings)") }
            }
        }

        SectionCard(title = "Account Profile", icon = Icons.Filled.Person) {
            Text("Email: $email", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            OutlinedTextField(
                value = fullName,
                onValueChange = { fullName = it },
                label = { Text("Full Name") },
                shape = RoundedCornerShape(13.dp),
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedTextField(
                value = phone,
                onValueChange = { phone = it },
                label = { Text("Phone") },
                shape = RoundedCornerShape(13.dp),
                modifier = Modifier.fillMaxWidth()
            )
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
                shape = RoundedCornerShape(13.dp)
            ) { Text("Save Profile", fontWeight = FontWeight.Bold) }
        }

        SectionCard(title = "Security Vault", icon = Icons.Filled.Security) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("App PIN Lock", fontWeight = FontWeight.Bold)
                    Text(
                        if (pinEnabled) "Active (4-6 digit PIN)" else "Not configured",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                StatusPill(
                    text = if (pinEnabled) "ON" else "OFF",
                    containerColor = if (pinEnabled) CreditGreenBright.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant,
                    contentColor = if (pinEnabled) CreditGreenBright else MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { showPinSheet = true },
                    shape = RoundedCornerShape(13.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(Icons.Filled.Lock, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (pinEnabled) "Change PIN" else "Set PIN", fontWeight = FontWeight.Bold)
                }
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
                        shape = RoundedCornerShape(13.dp)
                    ) { Text("Disable") }
                }
            }

            Divider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("Biometric Unlock", fontWeight = FontWeight.SemiBold)
                    Text(
                        "Fingerprint / Face ID on launch",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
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
            Text("Display Currency: INR (₹)", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ThemeChoiceCard(
                    title = "Light",
                    icon = Icons.Filled.LightMode,
                    selected = !darkTheme,
                    onClick = {
                        onToggleTheme(false)
                        onShowToast("Switched to light theme", ToastType.INFO)
                        scope.launch {
                            try {
                                ApiClient.getService(sessionManager).updatePreferences(PreferencesUpdateRequest(theme = "light"))
                            } catch (_: Exception) {}
                        }
                    },
                    modifier = Modifier.weight(1f)
                )
                ThemeChoiceCard(
                    title = "Obsidian Dark",
                    icon = Icons.Filled.DarkMode,
                    selected = darkTheme,
                    onClick = {
                        onToggleTheme(true)
                        onShowToast("Switched to dark theme", ToastType.INFO)
                        scope.launch {
                            try {
                                ApiClient.getService(sessionManager).updatePreferences(PreferencesUpdateRequest(theme = "dark"))
                            } catch (_: Exception) {}
                        }
                    },
                    modifier = Modifier.weight(1f)
                )
            }
        }

        SectionCard(title = "Sync Server & Backup", icon = Icons.Filled.Backup) {
            OutlinedTextField(
                value = serverUrl,
                onValueChange = { serverUrl = it },
                label = { Text("Backend API URL") },
                singleLine = true,
                shape = RoundedCornerShape(13.dp),
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = {
                        sessionManager.baseUrl = serverUrl
                        ApiClient.reset()
                        onShowToast("Backend URL updated", ToastType.SUCCESS)
                    },
                    shape = RoundedCornerShape(13.dp)
                ) { Text("Save URL", fontWeight = FontWeight.Bold) }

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
                    shape = RoundedCornerShape(13.dp)
                ) { Text("Export Backup") }
            }
        }
    }

    if (showPinSheet) {
        var newPin by remember { mutableStateOf("") }
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

        ModalBottomSheet(
            onDismissRequest = { showPinSheet = false },
            sheetState = sheetState,
            containerColor = MaterialTheme.colorScheme.surface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("Configure 4–6 Digit PIN", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                Text(
                    "Tap digits below, then tap the check button to save",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                PinKeypad(
                    pinLength = newPin.length,
                    onDigit = { d -> if (newPin.length < 6) newPin += d },
                    onBackspace = { if (newPin.isNotEmpty()) newPin = newPin.dropLast(1) },
                    onSubmit = {
                        if (newPin.length < 4) return@PinKeypad
                        scope.launch {
                            try {
                                ApiClient.getService(sessionManager).updatePin(PinUpdateRequest(true, newPin))
                                pinEnabled = true
                                sessionManager.pinEnabled = true
                                showPinSheet = false
                                onShowToast("App PIN enabled", ToastType.SUCCESS)
                            } catch (e: Exception) {
                                onShowToast(e.message ?: "Failed to set PIN", ToastType.ERROR)
                            }
                        }
                    }
                )
            }
        }
    }
}

@Composable
private fun ThemeChoiceCard(
    title: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = if (selected) MaterialTheme.colorScheme.primary.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(
            width = if (selected) 2.dp else 1.dp,
            color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant
        ),
        modifier = modifier.clip(RoundedCornerShape(16.dp)).clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                icon,
                contentDescription = null,
                tint = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = title,
                fontWeight = FontWeight.Bold,
                style = MaterialTheme.typography.labelLarge,
                color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
            )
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
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(CyanPulse.copy(alpha = 0.14f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, contentDescription = null, tint = CyanPulse, modifier = Modifier.size(18.dp))
                }
                Text(title, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
            }
            content()
        }
    }
}
