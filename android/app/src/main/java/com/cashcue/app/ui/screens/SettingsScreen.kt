package com.cashcue.app.ui.screens

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.material.icons.filled.CameraAlt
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
import com.cashcue.app.ui.components.ProfileAvatar
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.CyanPulse
import com.cashcue.app.ui.theme.EmeraldPrimary
import com.cashcue.app.ui.theme.HeroObsidianGradient
import com.cashcue.app.ui.theme.WarningAmber
import java.io.ByteArrayOutputStream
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
    var profilePhoto by remember { mutableStateOf(sessionManager.profilePhoto) }
    var pinEnabled by remember { mutableStateOf(sessionManager.pinEnabled) }
    var serverUrl by remember { mutableStateOf(sessionManager.baseUrl) }
    var notifPermissionGranted by remember {
        mutableStateOf(BankNotificationListenerService.isNotificationServiceEnabled(context))
    }
    var listenerBound by remember { mutableStateOf(sessionManager.listenerConnected) }
    var lastNotifLog by remember { mutableStateOf(sessionManager.lastNotificationLog) }
    var showPinSheet by remember { mutableStateOf(false) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        val encoded = encodeUriToSquareBase64(context, uri)
        if (encoded == null) {
            onShowToast("Could not process selected photo", ToastType.ERROR)
            return@rememberLauncherForActivityResult
        }
        profilePhoto = encoded
        sessionManager.profilePhoto = encoded
        scope.launch {
            try {
                val safeName = fullName.ifBlank { "CashCue User" }
                ApiClient.getService(sessionManager).updateProfile(
                    ProfileUpdateRequest(fullName = safeName, phone = phone, profilePhoto = encoded)
                )
                onShowToast("Profile photo updated", ToastType.SUCCESS)
            } catch (e: Exception) {
                onShowToast(e.message ?: "Saved photo locally", ToastType.INFO)
            }
        }
    }

    LaunchedEffect(Unit) {
        try {
            val s = ApiClient.getService(sessionManager).getSettings().settings
            fullName = s.fullName
            email = s.email
            phone = s.phone
            if (s.profilePhoto.isNotBlank()) {
                profilePhoto = s.profilePhoto
                sessionManager.profilePhoto = s.profilePhoto
            }
            pinEnabled = s.pinEnabled
            sessionManager.pinEnabled = s.pinEnabled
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
                        shape = RoundedCornerShape(13.dp),
                        modifier = Modifier.weight(1f).height(46.dp)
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
                        shape = RoundedCornerShape(13.dp),
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.24f)),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                        modifier = Modifier.weight(1f).height(46.dp)
                    ) { Text("Refresh Status", fontWeight = FontWeight.SemiBold) }
                }

                OutlinedButton(
                    onClick = { BankNotificationListenerService.openAppInfoSettings(context) },
                    shape = RoundedCornerShape(13.dp),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.24f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("App Info (Allow Restricted Settings)") }
            }
        }

        SectionCard(title = "Profile & Photo", icon = Icons.Filled.Person) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                ProfileAvatar(
                    name = fullName.ifBlank { email.ifBlank { "CC" } },
                    photoBase64 = profilePhoto,
                    size = 74.dp,
                    onClick = { photoPickerLauncher.launch("image/*") }
                )
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = fullName.ifBlank { "CashCue User" },
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.titleSmall
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { photoPickerLauncher.launch("image/*") },
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(Icons.Filled.CameraAlt, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(if (profilePhoto.isBlank()) "Add Photo" else "Change", fontWeight = FontWeight.SemiBold)
                        }
                        if (profilePhoto.isNotBlank()) {
                            TextButton(
                                onClick = {
                                    profilePhoto = ""
                                    sessionManager.profilePhoto = ""
                                    scope.launch {
                                        try {
                                            ApiClient.getService(sessionManager).updateProfile(
                                                ProfileUpdateRequest(fullName.ifBlank { "User" }, phone, "")
                                            )
                                            onShowToast("Profile photo removed", ToastType.INFO)
                                        } catch (_: Exception) {}
                                    }
                                }
                            ) { Text("Remove") }
                        }
                    }
                }
            }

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
                            ApiClient.getService(sessionManager).updateProfile(
                                ProfileUpdateRequest(fullName, phone, profilePhoto)
                            )
                            onShowToast("Profile updated", ToastType.SUCCESS)
                        } catch (e: Exception) {
                            onShowToast(e.message ?: "Update failed", ToastType.ERROR)
                        }
                    }
                },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.height(48.dp)
            ) { Text("Save Profile", fontWeight = FontWeight.Bold) }
        }

        SectionCard(title = "Security Vault (4-Digit PIN)", icon = Icons.Filled.Security) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f)) {
                    Text("4-Digit App PIN Lock", fontWeight = FontWeight.Bold)
                    Text(
                        if (pinEnabled) "Required immediately after login" else "Not configured",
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
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(Icons.Filled.Lock, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (pinEnabled) "Change 4-Digit PIN" else "Set 4-Digit PIN", fontWeight = FontWeight.Bold)
                }
                if (pinEnabled) {
                    OutlinedButton(
                        onClick = {
                            scope.launch {
                                try {
                                    ApiClient.getService(sessionManager).updatePin(PinUpdateRequest(false))
                                    pinEnabled = false
                                    sessionManager.pinEnabled = false
                                    onShowToast("4-Digit PIN disabled", ToastType.INFO)
                                } catch (_: Exception) {}
                            }
                        },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.height(48.dp)
                    ) { Text("Disable") }
                }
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
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.height(48.dp)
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
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.height(48.dp)
                ) { Text("Export Backup") }
            }
        }
    }

    if (showPinSheet) {
        var newPin by remember { mutableStateOf("") }
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

        fun savePin(candidate: String) {
            if (candidate.length != 4) return
            scope.launch {
                try {
                    ApiClient.getService(sessionManager).updatePin(PinUpdateRequest(true, candidate))
                    pinEnabled = true
                    sessionManager.pinEnabled = true
                    showPinSheet = false
                    onShowToast("4-Digit Security PIN enabled", ToastType.SUCCESS)
                } catch (e: Exception) {
                    onShowToast(e.message ?: "Failed to set PIN", ToastType.ERROR)
                }
            }
        }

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
                Text("Set 4-Digit Security PIN", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                Text(
                    "Enter 4 digits to lock CashCue after login",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                PinKeypad(
                    pinLength = newPin.length,
                    maxDigits = 4,
                    onDigit = { d ->
                        if (newPin.length < 4) {
                            val next = newPin + d
                            newPin = next
                            if (next.length == 4) {
                                savePin(next)
                            }
                        }
                    },
                    onBackspace = { if (newPin.isNotEmpty()) newPin = newPin.dropLast(1) },
                    onClear = { newPin = "" },
                    onSubmit = { savePin(newPin) }
                )
            }
        }
    }
}

private fun encodeUriToSquareBase64(context: Context, uri: Uri): String? {
    return try {
        val stream = context.contentResolver.openInputStream(uri) ?: return null
        val decoded = stream.use { BitmapFactory.decodeStream(it) } ?: return null
        val side = minOf(decoded.width, decoded.height)
        val x = (decoded.width - side) / 2
        val y = (decoded.height - side) / 2
        val cropped = Bitmap.createBitmap(decoded, x, y, side, side)
        val scaled = Bitmap.createScaledBitmap(cropped, 256, 256, true)
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 80, out)
        val base64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        "data:image/jpeg;base64,$base64"
    } catch (_: Exception) {
        null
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
