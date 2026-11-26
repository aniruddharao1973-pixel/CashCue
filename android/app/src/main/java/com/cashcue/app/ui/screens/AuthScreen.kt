package com.cashcue.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.ForgotPasswordRequest
import com.cashcue.app.data.model.LoginRequest
import com.cashcue.app.data.model.RegisterRequest
import com.cashcue.app.data.model.ResetPasswordRequest
import com.cashcue.app.data.model.UserProfile
import com.cashcue.app.data.model.VerifyOtpRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.theme.CyanPulse
import com.cashcue.app.ui.theme.EmeraldPrimary
import com.cashcue.app.ui.theme.HeroObsidianGradient
import com.cashcue.app.ui.theme.WarningAmber
import kotlinx.coroutines.launch

@Composable
fun AuthScreen(
    sessionManager: SessionManager,
    onAuthenticated: (UserProfile) -> Unit,
    onShowToast: (String, ToastType) -> Unit = { _, _ -> }
) {
    val scope = rememberCoroutineScope()
    var isRegister by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var serverUrl by remember { mutableStateOf(sessionManager.baseUrl) }
    var showServerConfig by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var failedAttempts by remember { mutableStateOf(0) }
    var showForgotDialog by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(HeroObsidianGradient)
                .padding(22.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(50.dp)
                            .clip(RoundedCornerShape(15.dp))
                            .background(Brush.linearGradient(listOf(EmeraldPrimary, CyanPulse))),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            Icons.Filled.AccountBalanceWallet,
                            contentDescription = null,
                            tint = Color(0xFF022C22),
                            modifier = Modifier.size(26.dp)
                        )
                    }
                    Column {
                        Text(
                            text = "CashCue",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                        Text(
                            text = "Auto-sync bank & UPI alerts across Android & Web",
                            style = MaterialTheme.typography.bodySmall,
                            color = Color.White.copy(alpha = 0.78f)
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color.White.copy(alpha = 0.08f))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            Icons.Filled.NotificationsActive,
                            contentDescription = null,
                            tint = Color(0xFF34D399),
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Kotak & GPay Live Capture",
                            style = MaterialTheme.typography.labelMedium,
                            color = Color.White
                        )
                    }
                    StatusPill(
                        text = "V1.0",
                        containerColor = EmeraldPrimary.copy(alpha = 0.25f),
                        contentColor = Color(0xFF6EE7B7)
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(20.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(false to "Sign In", true to "Create Account").forEach { (regMode, label) ->
                        val active = isRegister == regMode
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(11.dp))
                                .background(
                                    if (active) MaterialTheme.colorScheme.surface else Color.Transparent
                                )
                                .clickable {
                                    isRegister = regMode
                                    error = null
                                }
                                .padding(vertical = 10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.labelLarge,
                                color = if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                AnimatedVisibility(visible = error != null) {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp)
                    ) {
                        Text(
                            text = error.orEmpty(),
                            color = MaterialTheme.colorScheme.onErrorContainer,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(12.dp)
                        )
                    }
                }

                AnimatedVisibility(visible = !isRegister && failedAttempts >= 2) {
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(
                            containerColor = WarningAmber.copy(alpha = 0.14f)
                        ),
                        border = BorderStroke(1.dp, WarningAmber.copy(alpha = 0.45f)),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "Psst… twice in a row! 😅 I think you forgot your password — let's rescue your vault with an OTP!",
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Bold
                            )
                            Button(
                                onClick = { showForgotDialog = true },
                                shape = RoundedCornerShape(11.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Filled.Key, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Reset Password with OTP", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }

                AnimatedVisibility(visible = isRegister) {
                    Column {
                        OutlinedTextField(
                            value = fullName,
                            onValueChange = { fullName = it },
                            label = { Text("Full Name") },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        OutlinedTextField(
                            value = phone,
                            onValueChange = { phone = it },
                            label = { Text("Phone (optional)") },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                    }
                }

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Password") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    trailingIcon = {
                        IconButton(onClick = { showPassword = !showPassword }) {
                            Icon(
                                if (showPassword) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                contentDescription = "Toggle password"
                            )
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(onClick = { showServerConfig = !showServerConfig }) {
                        Text(if (showServerConfig) "Hide Backend URL" else "Configure Backend URL")
                    }
                    if (!isRegister) {
                        TextButton(onClick = { showForgotDialog = true }) {
                            Text("Forgot password?", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }

                AnimatedVisibility(visible = showServerConfig) {
                    Column {
                        OutlinedTextField(
                            value = serverUrl,
                            onValueChange = { serverUrl = it },
                            label = { Text("Backend API URL") },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                Button(
                    onClick = {
                        scope.launch {
                            loading = true
                            error = null
                            try {
                                sessionManager.baseUrl = serverUrl
                                ApiClient.reset()
                                val api = ApiClient.getService(sessionManager)
                                val res = if (isRegister) {
                                    api.register(RegisterRequest(fullName.trim(), email.trim(), password, phone.trim()))
                                } else {
                                    api.login(LoginRequest(email.trim(), password))
                                }
                                sessionManager.token = res.token
                                sessionManager.darkTheme = res.user.theme == "dark"
                                sessionManager.pinEnabled = res.user.pinEnabled
                                sessionManager.autoLockSeconds = res.user.autoLockSeconds
                                sessionManager.userName = res.user.fullName
                                sessionManager.profilePhoto = res.user.profilePhoto
                                failedAttempts = 0
                                onShowToast("Welcome back, ${res.user.fullName}!", ToastType.SUCCESS)
                                onAuthenticated(res.user)
                            } catch (e: Exception) {
                                error = e.message ?: "Authentication failed"
                                if (!isRegister) failedAttempts += 1
                                onShowToast(error!!, ToastType.ERROR)
                            } finally {
                                loading = false
                            }
                        }
                    },
                    enabled = !loading && email.isNotBlank() && password.length >= 6 && (!isRegister || fullName.isNotBlank()),
                    shape = RoundedCornerShape(15.dp),
                    modifier = Modifier.fillMaxWidth().height(54.dp)
                ) {
                    if (loading) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(20.dp),
                            strokeWidth = 2.dp,
                            color = MaterialTheme.colorScheme.onPrimary
                        )
                        Spacer(Modifier.width(10.dp))
                    }
                    Text(
                        if (loading) "Signing in..." else if (isRegister) "Create Account" else "Sign In",
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }

    if (showForgotDialog) {
        ForgotPasswordDialog(
            sessionManager = sessionManager,
            serverUrl = serverUrl,
            initialIdentifier = email,
            onDismiss = { showForgotDialog = false },
            onResetSuccess = { restoredEmail ->
                email = restoredEmail
                password = ""
                failedAttempts = 0
                error = null
                showForgotDialog = false
                onShowToast("Password updated! Sign in with your new password.", ToastType.SUCCESS)
            }
        )
    }
}

@Composable
private fun ForgotPasswordDialog(
    sessionManager: SessionManager,
    serverUrl: String,
    initialIdentifier: String,
    onDismiss: () -> Unit,
    onResetSuccess: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var step by remember { mutableStateOf(1) }
    var identifier by remember { mutableStateOf(initialIdentifier) }
    var otp by remember { mutableStateOf("") }
    var demoOtp by remember { mutableStateOf<String?>(null) }
    var maskedTarget by remember { mutableStateOf("") }
    var resetToken by remember { mutableStateOf("") }
    var resolvedEmail by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var dialogError by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                when (step) {
                    1 -> "Rescue Your Vault"
                    2 -> "Enter 6-Digit OTP"
                    else -> "Set New Password"
                },
                fontWeight = FontWeight.Bold
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (dialogError != null) {
                    Text(
                        text = dialogError!!,
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                when (step) {
                    1 -> {
                        Text(
                            "Enter your registered email or phone number to receive a 6-digit recovery OTP.",
                            style = MaterialTheme.typography.bodySmall
                        )
                        OutlinedTextField(
                            value = identifier,
                            onValueChange = { identifier = it },
                            label = { Text("Email or Phone") },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    2 -> {
                        Text(
                            "Enter the 6-digit OTP for $maskedTarget",
                            style = MaterialTheme.typography.bodySmall
                        )
                        if (!demoOtp.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = EmeraldPrimary.copy(alpha = 0.14f),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = "Verification OTP: $demoOtp",
                                    color = EmeraldPrimary,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(10.dp)
                                )
                            }
                        }
                        OutlinedTextField(
                            value = otp,
                            onValueChange = { val clean = it.filter(Char::isDigit).take(6); otp = clean },
                            label = { Text("6-Digit OTP") },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    else -> {
                        OutlinedTextField(
                            value = newPassword,
                            onValueChange = { newPassword = it },
                            label = { Text("New Password") },
                            singleLine = true,
                            visualTransformation = PasswordVisualTransformation(),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = confirmPassword,
                            onValueChange = { confirmPassword = it },
                            label = { Text("Confirm Password") },
                            singleLine = true,
                            visualTransformation = PasswordVisualTransformation(),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                enabled = !busy && when (step) {
                    1 -> identifier.isNotBlank()
                    2 -> otp.length == 6
                    else -> newPassword.length >= 6 && newPassword == confirmPassword
                },
                onClick = {
                    scope.launch {
                        busy = true
                        dialogError = null
                        try {
                            sessionManager.baseUrl = serverUrl
                            ApiClient.reset()
                            val api = ApiClient.getService(sessionManager)
                            when (step) {
                                1 -> {
                                    val res = api.requestPasswordReset(ForgotPasswordRequest(identifier.trim()))
                                    demoOtp = res.demoOtp
                                    maskedTarget = res.maskedTarget.ifBlank { identifier.trim() }
                                    step = 2
                                }
                                2 -> {
                                    val res = api.verifyResetOtp(VerifyOtpRequest(identifier.trim(), otp.trim()))
                                    resetToken = res.resetToken
                                    resolvedEmail = res.email
                                    step = 3
                                }
                                else -> {
                                    api.resetPassword(ResetPasswordRequest(resetToken, newPassword, confirmPassword))
                                    onResetSuccess(resolvedEmail.ifBlank { identifier.trim() })
                                }
                            }
                        } catch (e: Exception) {
                            dialogError = e.message ?: "Request failed"
                        } finally {
                            busy = false
                        }
                    }
                }
            ) {
                Text(
                    if (busy) "Please wait..."
                    else when (step) {
                        1 -> "Send OTP"
                        2 -> "Verify OTP"
                        else -> "Save Password"
                    }
                )
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}
