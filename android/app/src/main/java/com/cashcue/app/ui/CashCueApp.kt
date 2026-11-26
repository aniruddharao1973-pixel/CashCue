package com.cashcue.app.ui

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.PinVerifyRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.security.BiometricHelper
import com.cashcue.app.ui.components.CashCueToastBanner
import com.cashcue.app.ui.components.ToastMessage
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.screens.*
import com.cashcue.app.ui.theme.CashCueTheme
import com.cashcue.app.ui.theme.HeroGradient
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun CashCueApp(activity: FragmentActivity, sessionManager: SessionManager) {
    var darkTheme by remember { mutableStateOf(sessionManager.darkTheme) }
    var unlocked by remember { mutableStateOf(!sessionManager.pinEnabled && !sessionManager.biometricEnabled) }
    var activeToast by remember { mutableStateOf<ToastMessage?>(null) }

    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route

    val showBottomBar = currentRoute in listOf(
        "dashboard",
        "banks",
        "reports",
        "settings"
    ) || currentRoute?.startsWith("transactions") == true

    LaunchedEffect(activeToast?.id) {
        if (activeToast != null) {
            delay(3200)
            activeToast = null
        }
    }

    fun showToast(text: String, type: ToastType = ToastType.INFO) {
        activeToast = ToastMessage(text = text, type = type)
    }

    CashCueTheme(darkTheme = darkTheme) {
        Box(Modifier.fillMaxSize()) {
            if (sessionManager.isLoggedIn() && !unlocked && currentRoute != "splash" && currentRoute != "auth") {
                LockGateScreen(
                    activity = activity,
                    sessionManager = sessionManager,
                    onUnlocked = {
                        unlocked = true
                        showToast("CashCue unlocked", ToastType.SUCCESS)
                    }
                )
            } else {
                Scaffold(
                    bottomBar = {
                        if (showBottomBar) {
                            NavigationBar(
                                tonalElevation = 8.dp,
                                containerColor = MaterialTheme.colorScheme.surface
                            ) {
                                NavigationBarItem(
                                    selected = currentRoute == "dashboard",
                                    onClick = { navController.navigate("dashboard") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Filled.Home, contentDescription = "Dashboard") },
                                    label = { Text("Home", fontWeight = FontWeight.SemiBold) }
                                )
                                NavigationBarItem(
                                    selected = currentRoute?.startsWith("transactions") == true,
                                    onClick = { navController.navigate("transactions") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Filled.List, contentDescription = "Transactions") },
                                    label = { Text("Txns", fontWeight = FontWeight.SemiBold) }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "banks",
                                    onClick = { navController.navigate("banks") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Filled.AccountBalance, contentDescription = "Banks") },
                                    label = { Text("Banks", fontWeight = FontWeight.SemiBold) }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "reports",
                                    onClick = { navController.navigate("reports") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Filled.BarChart, contentDescription = "Reports") },
                                    label = { Text("Reports", fontWeight = FontWeight.SemiBold) }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "settings",
                                    onClick = { navController.navigate("settings") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Filled.Settings, contentDescription = "Settings") },
                                    label = { Text("Settings", fontWeight = FontWeight.SemiBold) }
                                )
                            }
                        }
                    }
                ) { innerPadding ->
                    Box(Modifier.padding(innerPadding)) {
                        NavHost(
                            navController = navController,
                            startDestination = "splash",
                            enterTransition = { fadeIn(animationSpec = tween(220)) },
                            exitTransition = { fadeOut(animationSpec = tween(180)) }
                        ) {
                            composable("splash") {
                                SplashScreen(onFinished = {
                                    val target = if (sessionManager.isLoggedIn()) "dashboard" else "auth"
                                    navController.navigate(target) {
                                        popUpTo("splash") { inclusive = true }
                                    }
                                })
                            }
                            composable("auth") {
                                AuthScreen(
                                    sessionManager = sessionManager,
                                    onAuthenticated = { user ->
                                        darkTheme = user.theme == "dark"
                                        unlocked = true
                                        navController.navigate("dashboard") {
                                            popUpTo("auth") { inclusive = true }
                                        }
                                    },
                                    onShowToast = ::showToast
                                )
                            }
                            composable("dashboard") {
                                DashboardScreen(
                                    sessionManager = sessionManager,
                                    onOpenTransaction = { id -> navController.navigate("transaction/$id") },
                                    onOpenCategories = { navController.navigate("categories") }
                                )
                            }
                            composable(
                                route = "transactions?bankId={bankId}",
                                arguments = listOf(navArgument("bankId") {
                                    type = NavType.IntType
                                    defaultValue = -1
                                })
                            ) { entry ->
                                val bId = entry.arguments?.getInt("bankId") ?: -1
                                TransactionsScreen(
                                    sessionManager = sessionManager,
                                    initialBankId = if (bId > 0) bId else null,
                                    onOpenDetail = { id -> navController.navigate("transaction/$id") },
                                    onShowToast = ::showToast
                                )
                            }
                            composable(
                                route = "transaction/{id}",
                                arguments = listOf(navArgument("id") { type = NavType.IntType })
                            ) { entry ->
                                val id = entry.arguments?.getInt("id") ?: 0
                                TransactionDetailScreen(
                                    sessionManager = sessionManager,
                                    transactionId = id,
                                    onBack = { navController.popBackStack() },
                                    onShowToast = ::showToast
                                )
                            }
                            composable("banks") {
                                BankAccountsScreen(
                                    sessionManager = sessionManager,
                                    onViewBankTransactions = { bankId ->
                                        navController.navigate("transactions?bankId=$bankId")
                                    },
                                    onShowToast = ::showToast
                                )
                            }
                            composable("categories") {
                                CategoriesScreen(
                                    sessionManager = sessionManager,
                                    onBack = { navController.popBackStack() },
                                    onShowToast = ::showToast
                                )
                            }
                            composable("reports") {
                                ReportsScreen(
                                    sessionManager = sessionManager,
                                    onShowToast = ::showToast
                                )
                            }
                            composable("settings") {
                                SettingsScreen(
                                    sessionManager = sessionManager,
                                    darkTheme = darkTheme,
                                    onToggleTheme = { isDark ->
                                        darkTheme = isDark
                                        sessionManager.darkTheme = isDark
                                    },
                                    onLogout = {
                                        sessionManager.clearAuth()
                                        showToast("Signed out", ToastType.INFO)
                                        navController.navigate("auth") {
                                            popUpTo(0) { inclusive = true }
                                        }
                                    },
                                    onShowToast = ::showToast
                                )
                            }
                        }
                    }
                }
            }

            CashCueToastBanner(
                toast = activeToast,
                onDismiss = { activeToast = null },
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .statusBarsPadding()
            )
        }
    }
}

@Composable
private fun LockGateScreen(
    activity: FragmentActivity,
    sessionManager: SessionManager,
    onUnlocked: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        if (sessionManager.biometricEnabled && BiometricHelper.isBiometricAvailable(activity)) {
            BiometricHelper.authenticate(
                activity = activity,
                onSuccess = onUnlocked,
                onError = { msg -> error = msg }
            )
        }
    }

    Surface(Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.fillMaxSize().padding(28.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(22.dp))
                    .background(HeroGradient),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Filled.Shield, contentDescription = null, tint = Color.White, modifier = Modifier.size(34.dp))
            }
            Spacer(Modifier.height(16.dp))
            Text("CashCue Locked", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(4.dp))
            Text(
                "Enter your PIN or use biometric unlock",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(16.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                repeat(6) { idx ->
                    val filled = idx < pin.length
                    Box(
                        modifier = Modifier
                            .size(13.dp)
                            .clip(CircleShape)
                            .background(if (filled) MaterialTheme.colorScheme.primary else Color.Transparent)
                            .border(
                                width = 2.dp,
                                color = if (filled) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant,
                                shape = CircleShape
                            )
                    )
                }
            }

            Spacer(Modifier.height(14.dp))
            if (error != null) {
                Text(error!!, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                Spacer(Modifier.height(8.dp))
            }
            if (sessionManager.pinEnabled) {
                OutlinedTextField(
                    value = pin,
                    onValueChange = { pin = it.filter(Char::isDigit).take(6) },
                    label = { Text("Enter App PIN") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(12.dp))
                Button(
                    onClick = {
                        scope.launch {
                            try {
                                val res = ApiClient.getService(sessionManager).verifyPin(PinVerifyRequest(pin))
                                if (res.valid) onUnlocked() else {
                                    error = "Incorrect PIN"
                                    pin = ""
                                }
                            } catch (e: Exception) {
                                error = e.message ?: "Verification failed"
                            }
                        }
                    },
                    enabled = pin.length >= 4,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(50.dp)
                ) { Text("Unlock with PIN", fontWeight = FontWeight.Bold) }
            }
            if (sessionManager.biometricEnabled) {
                Spacer(Modifier.height(10.dp))
                OutlinedButton(
                    onClick = {
                        BiometricHelper.authenticate(
                            activity = activity,
                            onSuccess = onUnlocked,
                            onError = { error = it }
                        )
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(Icons.Filled.Fingerprint, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Use Biometric")
                }
            }
        }
    }
}
