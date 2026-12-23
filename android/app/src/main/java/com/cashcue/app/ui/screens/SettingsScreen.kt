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
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Backup
import androidx.compose.material.icons.filled.BatteryChargingFull
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.AuthEventDto
import com.cashcue.app.data.model.PinUpdateRequest
import com.cashcue.app.data.model.PinVerifyRequest
import com.cashcue.app.data.model.PreferencesUpdateRequest
import com.cashcue.app.data.model.ProfileUpdateRequest
import com.cashcue.app.data.model.SecurityActivityResponse
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.service.SyncScheduler
import com.cashcue.app.ui.components.PinKeypad
import com.cashcue.app.ui.components.ProfileAvatar
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.CyanPulse
import com.cashcue.app.ui.theme.DebitRedBright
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
    onAutoLockChanged: (Int) -> Unit = {},
    onLogout: () -> Unit,
    onShowToast: (String, ToastType) -> Unit = { _, _ -> }
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()

    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var profilePhoto by remember { mutableStateOf(sessionManager.profilePhoto) }
    var pinEnabled by remember { mutableStateOf(sessionManager.pinEnabled) }
    var autoLockSeconds by remember { mutableStateOf(sessionManager.autoLockSeconds) }
    var serverUrl by remember { mutableStateOf(sessionManager.baseUrl) }
    var notifPermissionGranted by remember {
        mutableStateOf(BankNotificationListenerService.isNotificationServiceEnabled(context))
    }
    var listenerBound by remember {
        mutableStateOf(BankNotificationListenerService.isServiceAlive() || sessionManager.listenerConnected)
    }
    var lastNotifLog by remember { mutableStateOf(sessionManager.lastNotificationLog) }
    var pendingCount by remember { mutableStateOf(sessionManager.getPendingNotifications().size) }
    var batteryUnrestricted by remember {
        mutableStateOf(BankNotificationListenerService.isIgnoringBatteryOptimizations(context))
    }

    fun refreshListenerDiagnostics(requestRebind: Boolean = true) {
        SyncScheduler.ensureWatchdogScheduled(context)
        notifPermissionGranted = if (requestRebind) {
            BankNotificationListenerService.ensureListenerBound(context, allowComponentToggle = true)
        } else {
            BankNotificationListenerService.isNotificationServiceEnabled(context)
        }
        listenerBound = notifPermissionGranted && (BankNotificationListenerService.isServiceAlive() || sessionManager.listenerConnected)
        lastNotifLog = sessionManager.lastNotificationLog
        pendingCount = sessionManager.getPendingNotifications().size
        batteryUnrestricted = BankNotificationListenerService.isIgnoringBatteryOptimizations(context)
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                refreshListenerDiagnostics(requestRebind = true)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    var showPinSheet by remember { mutableStateOf(false) }
    var showServerPinDialog by remember { mutableStateOf(false) }
    var showServerUrlDialog by remember { mutableStateOf(false) }
    var securityActivity by remember { mutableStateOf(SecurityActivityResponse()) }
    var activityTab by remember { mutableStateOf(0) } // 0 = Login Activity, 1 = Failed Attempts
    var loadingActivity by remember { mutableStateOf(false) }

    fun refreshSecurityActivity() {
        loadingActivity = true
        scope.launch {
            try {
                securityActivity = ApiClient.getService(sessionManager).getSecurityActivity()
            } catch (_: Exception) {
            } finally {
                loadingActivity = false
            }
        }
    }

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
            autoLockSeconds = s.autoLockSeconds
            sessionManager.autoLockSeconds = s.autoLockSeconds
        } catch (_: Exception) {}
        refreshSecurityActivity()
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

        // Notification Engine Hero Card
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(HeroObsidianGradient)
                .border(1.dp, EmeraldPrimary.copy(alpha = 0.28f), RoundedCornerShape(24.dp))
                .padding(18.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(
                                    (if (notifPermissionGranted && listenerBound) EmeraldPrimary else WarningAmber)
                                        .copy(alpha = 0.16f)
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                if (notifPermissionGranted) Icons.Filled.NotificationsActive else Icons.Filled.Notifications,
                                contentDescription = null,
                                tint = if (notifPermissionGranted && listenerBound) EmeraldPrimary else WarningAmber,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Column {
                            Text(
                                "Notification Engine",
                                color = Color.White,
                                fontWeight = FontWeight.ExtraBold,
                                style = MaterialTheme.typography.titleMedium
                            )
                            Text(
                                text = if (pendingCount > 0) "$pendingCount payment(s) queued" else "Real-time UPI & bank parser",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.65f)
                            )
                        }
                    }
                    StatusPill(
                        text = if (notifPermissionGranted) {
                            if (listenerBound) "BOUND LIVE" else "DISCONNECTED"
                        } else "SETUP NEEDED",
                        containerColor = if (notifPermissionGranted && listenerBound) EmeraldPrimary.copy(alpha = 0.22f) else WarningAmber.copy(alpha = 0.22f),
                        contentColor = if (notifPermissionGranted && listenerBound) Color(0xFF6EE7B7) else Color(0xFFFCD34D)
                    )
                }

                // Compact live status tiles
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.White.copy(alpha = 0.07f))
                            .padding(horizontal = 10.dp, vertical = 8.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text("Notification Access", style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.62f))
                            Text(
                                text = if (notifPermissionGranted) "Allowed" else "Off",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (notifPermissionGranted) Color(0xFF6EE7B7) else Color(0xFFFCD34D)
                            )
                        }
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.White.copy(alpha = 0.07f))
                            .padding(horizontal = 10.dp, vertical = 8.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text("Background Sync", style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.62f))
                            Text(
                                text = if (batteryUnrestricted) "Unrestricted" else "Restricted",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (batteryUnrestricted) Color(0xFF6EE7B7) else Color(0xFFFCD34D)
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color.White.copy(alpha = 0.07f))
                        .padding(horizontal = 12.dp, vertical = 10.dp)
                ) {
                    Text(
                        "Last event: $lastNotifLog",
                        style = MaterialTheme.typography.labelSmall,
                        color = Color.White.copy(alpha = 0.82f),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (!notifPermissionGranted) {
                    Text(
                        "Android 13+ tip: If toggle is blocked, open App Info → ⋮ menu → Allow restricted settings, then enable Notification Access.",
                        style = MaterialTheme.typography.labelSmall,
                        color = Color.White.copy(alpha = 0.72f)
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { BankNotificationListenerService.openNotificationAccessSettings(context) },
                        shape = RoundedCornerShape(13.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                        modifier = Modifier.weight(1f).height(46.dp)
                    ) {
                        Text(
                            text = "Access Settings",
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    OutlinedButton(
                        onClick = {
                            refreshListenerDiagnostics(requestRebind = true)
                            scope.launch {
                                BankNotificationListenerService.refreshTokenIfNeeded(context, force = true)
                                BankNotificationListenerService.catchUpActiveNotifications()
                                BankNotificationListenerService.flushPending(context)
                                refreshListenerDiagnostics(requestRebind = false)
                                onShowToast(
                                    when {
                                        !notifPermissionGranted -> "Permission still disabled"
                                        pendingCount > 0 -> "$pendingCount queued payment(s) — auto-retry active"
                                        listenerBound -> "24/7 Notification listener active"
                                        else -> "Rebind requested — toggle Notification Access off & on if still disconnected"
                                    },
                                    if (notifPermissionGranted && listenerBound && pendingCount == 0) ToastType.SUCCESS else ToastType.INFO
                                )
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
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                        modifier = Modifier.weight(1f).height(46.dp)
                    ) {
                        Text(
                            text = if (pendingCount > 0) "Sync ($pendingCount)" else "Refresh Status",
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                if (!batteryUnrestricted) {
                    OutlinedButton(
                        onClick = { BankNotificationListenerService.openBatteryOptimizationSettings(context) },
                        shape = RoundedCornerShape(13.dp),
                        border = BorderStroke(1.dp, WarningAmber.copy(alpha = 0.5f)),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFFCD34D)),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        Icon(Icons.Filled.BatteryChargingFull, contentDescription = null, modifier = Modifier.size(17.dp))
                        Spacer(Modifier.width(7.dp))
                        Text(
                            text = "Allow Unrestricted Battery",
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                Text(
                    text = BankNotificationListenerService.getOemGuidance(),
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White.copy(alpha = 0.72f)
                )

                OutlinedButton(
                    onClick = { BankNotificationListenerService.openOemBackgroundSettings(context) },
                    shape = RoundedCornerShape(13.dp),
                    border = BorderStroke(1.dp, EmeraldPrimary.copy(alpha = 0.42f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFF6EE7B7)),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                    modifier = Modifier.fillMaxWidth().height(44.dp)
                ) {
                    Text(
                        text = "24/7 Auto-Start & Background Settings",
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (!notifPermissionGranted) {
                    OutlinedButton(
                        onClick = { BankNotificationListenerService.openAppInfoSettings(context) },
                        shape = RoundedCornerShape(13.dp),
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.22f)),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White.copy(alpha = 0.9f)),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                        modifier = Modifier.fillMaxWidth().height(44.dp)
                    ) {
                        Text(
                            text = "App Info (Restricted Settings)",
                            fontWeight = FontWeight.Medium,
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }

        SectionCard(title = "Profile & Photo", icon = Icons.Filled.Person) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Box(modifier = Modifier.size(76.dp)) {
                    ProfileAvatar(
                        name = fullName.ifBlank { email.ifBlank { "CC" } },
                        photoBase64 = profilePhoto,
                        size = 76.dp,
                        onClick = { photoPickerLauncher.launch("image/*") }
                    )
                    Surface(
                        shape = CircleShape,
                        color = EmeraldPrimary,
                        border = BorderStroke(2.dp, MaterialTheme.colorScheme.surface),
                        modifier = Modifier
                            .size(26.dp)
                            .align(Alignment.BottomEnd)
                            .clip(CircleShape)
                            .clickable { photoPickerLauncher.launch("image/*") }
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                Icons.Filled.CameraAlt,
                                contentDescription = "Change Photo",
                                tint = Color(0xFF022C22),
                                modifier = Modifier.size(14.dp)
                            )
                        }
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = fullName.ifBlank { "CashCue User" },
                        fontWeight = FontWeight.ExtraBold,
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Icon(
                            Icons.Filled.Email,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(13.dp)
                        )
                        Text(
                            text = email.ifBlank { "Signed in" },
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier.padding(top = 4.dp)
                    ) {
                        OutlinedButton(
                            onClick = { photoPickerLauncher.launch("image/*") },
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 0.dp),
                            modifier = Modifier.height(34.dp)
                        ) {
                            Text(
                                if (profilePhoto.isBlank()) "Add Photo" else "Change Photo",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold
                            )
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
                                },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                                modifier = Modifier.height(34.dp)
                            ) {
                                Text("Remove", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            }

            OutlinedTextField(
                value = fullName,
                onValueChange = { fullName = it },
                label = { Text("Full Name") },
                leadingIcon = { Icon(Icons.Filled.Person, contentDescription = null, modifier = Modifier.size(18.dp)) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedTextField(
                value = phone,
                onValueChange = { phone = it },
                label = { Text("Phone Number") },
                leadingIcon = { Icon(Icons.Filled.Phone, contentDescription = null, modifier = Modifier.size(18.dp)) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
            Button(
                onClick = {
                    scope.launch {
                        try {
                            ApiClient.getService(sessionManager).updateProfile(
                                ProfileUpdateRequest(fullName, phone, profilePhoto)
                            )
                            sessionManager.userName = fullName
                            onShowToast("Profile updated", ToastType.SUCCESS)
                        } catch (e: Exception) {
                            onShowToast(e.message ?: "Update failed", ToastType.ERROR)
                        }
                    }
                },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().height(48.dp)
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

            Divider(color = MaterialTheme.colorScheme.outlineVariant)

            Text(
                "Auto-Lock Inactivity Timeout",
                fontWeight = FontWeight.Bold,
                style = MaterialTheme.typography.titleSmall
            )
            Text(
                "Automatically displays the PIN lock screen when idle",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(30 to "30s", 60 to "1m", 120 to "2m", 300 to "5m", 0 to "Off").forEach { (secs, label) ->
                    val selected = autoLockSeconds == secs
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(999.dp))
                            .clickable {
                                autoLockSeconds = secs
                                onAutoLockChanged(secs)
                                onShowToast(
                                    if (secs == 0) "Auto-Lock disabled" else "Auto-Lock set to $label",
                                    ToastType.INFO
                                )
                                scope.launch {
                                    try {
                                        ApiClient.getService(sessionManager).updatePreferences(
                                            PreferencesUpdateRequest(autoLockSeconds = secs)
                                        )
                                    } catch (_: Exception) {}
                                }
                            }
                    ) {
                        Box(
                            modifier = Modifier.padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (selected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }

        SectionCard(title = "Security Activity", icon = Icons.Filled.Lock) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "${securityActivity.summary.totalLogins} logins • ${securityActivity.summary.failedLast24h} failed (24h)",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                IconButton(onClick = { refreshSecurityActivity() }, enabled = !loadingActivity) {
                    Icon(Icons.Filled.Refresh, contentDescription = "Refresh Security Activity")
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant)
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    0 to "Login Activity (${securityActivity.loginActivity.size})",
                    1 to "Failed (${securityActivity.failedAttempts.size})"
                ).forEach { (tabIdx, title) ->
                    val active = activityTab == tabIdx
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(9.dp))
                            .background(if (active) MaterialTheme.colorScheme.surface else Color.Transparent)
                            .clickable { activityTab = tabIdx }
                            .padding(vertical = 8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = title,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            val eventsList: List<AuthEventDto> = if (activityTab == 0) {
                securityActivity.loginActivity
            } else {
                securityActivity.failedAttempts
            }

            if (eventsList.isEmpty()) {
                Text(
                    text = if (activityTab == 0) "No login events yet." else "Zero failed login or PIN attempts.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            } else {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 260.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    eventsList.forEach { evt ->
                        val isFailed = activityTab == 1
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f))
                                .padding(10.dp),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                if (isFailed) Icons.Filled.Warning else Icons.Filled.CheckCircle,
                                contentDescription = null,
                                tint = if (isFailed) DebitRedBright else CreditGreenBright,
                                modifier = Modifier.size(18.dp)
                            )
                            Column(Modifier.weight(1f)) {
                                Text(
                                    text = "${evt.deviceLabel} • ${evt.reason}",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "${evt.ipAddress.ifBlank { "Local" }} • ${evt.createdAt.take(16).replace("T", " ")}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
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
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f))
                    .padding(horizontal = 12.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        Icons.Filled.Lock,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(18.dp)
                    )
                    Column {
                        Text(
                            text = "Backend API URL",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Hidden • Protected by 4-Digit PIN",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                OutlinedButton(
                    onClick = {
                        serverUrl = sessionManager.baseUrl
                        if (pinEnabled) {
                            showServerPinDialog = true
                        } else {
                            showServerUrlDialog = true
                        }
                    },
                    shape = RoundedCornerShape(12.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                    modifier = Modifier.height(36.dp)
                ) {
                    Icon(Icons.Filled.Visibility, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("Show", fontWeight = FontWeight.Bold)
                }
            }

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
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) { Text("Export Backup JSON", fontWeight = FontWeight.SemiBold) }
        }
    }

    if (showServerPinDialog) {
        var verifyPinInput by remember { mutableStateOf("") }
        var pinError by remember { mutableStateOf<String?>(null) }
        var verifyingPin by remember { mutableStateOf(false) }

        fun verifyForServerUrl(candidate: String) {
            if (candidate.length != 4 || verifyingPin) return
            verifyingPin = true
            pinError = null
            scope.launch {
                try {
                    val res = ApiClient.getService(sessionManager).verifyPin(PinVerifyRequest(candidate))
                    if (res.valid) {
                        showServerPinDialog = false
                        showServerUrlDialog = true
                    } else {
                        val left = res.attemptsRemaining?.let { " ($it left)" } ?: ""
                        pinError = "Incorrect 4-digit PIN.$left"
                        verifyPinInput = ""
                    }
                } catch (e: Exception) {
                    pinError = e.message ?: "PIN verification failed"
                    verifyPinInput = ""
                } finally {
                    verifyingPin = false
                }
            }
        }

        Dialog(onDismissRequest = { if (!verifyingPin) showServerPinDialog = false }) {
            Surface(
                shape = RoundedCornerShape(24.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "Enter 4-Digit PIN",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        text = "Verify your Security PIN to view or edit the Backend API URL",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (pinError != null) {
                        Text(
                            text = pinError!!,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.error,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                    PinKeypad(
                        pinLength = verifyPinInput.length,
                        maxDigits = 4,
                        onDigit = { d ->
                            pinError = null
                            if (verifyPinInput.length < 4 && !verifyingPin) {
                                val next = verifyPinInput + d
                                verifyPinInput = next
                                if (next.length == 4) {
                                    verifyForServerUrl(next)
                                }
                            }
                        },
                        onBackspace = { if (verifyPinInput.isNotEmpty()) verifyPinInput = verifyPinInput.dropLast(1) },
                        onClear = {
                            pinError = null
                            verifyPinInput = ""
                        },
                        onSubmit = { verifyForServerUrl(verifyPinInput) }
                    )
                    if (verifyingPin) {
                        CircularProgressIndicator(modifier = Modifier.size(22.dp), strokeWidth = 2.dp)
                    }
                    TextButton(onClick = { showServerPinDialog = false }, enabled = !verifyingPin) {
                        Text("Cancel")
                    }
                }
            }
        }
    }

    if (showServerUrlDialog) {
        Dialog(onDismissRequest = { showServerUrlDialog = false }) {
            Surface(
                shape = RoundedCornerShape(24.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Text(
                        text = "Backend API URL",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        text = "Update the CashCue sync server endpoint used for notification uploads and account data.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedTextField(
                        value = serverUrl,
                        onValueChange = { serverUrl = it },
                        label = { Text("Server Endpoint URL") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { showServerUrlDialog = false },
                            shape = RoundedCornerShape(13.dp),
                            modifier = Modifier.weight(1f).height(46.dp)
                        ) { Text("Close") }
                        Button(
                            onClick = {
                                sessionManager.baseUrl = serverUrl
                                ApiClient.reset()
                                showServerUrlDialog = false
                                onShowToast("Backend URL updated", ToastType.SUCCESS)
                            },
                            shape = RoundedCornerShape(13.dp),
                            modifier = Modifier.weight(1f).height(46.dp)
                        ) { Text("Save URL", fontWeight = FontWeight.Bold) }
                    }
                }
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
