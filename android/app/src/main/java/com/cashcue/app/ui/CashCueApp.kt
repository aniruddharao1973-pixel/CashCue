package com.cashcue.app.ui

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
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
import com.cashcue.app.ui.components.CashCueFloatingNavBar
import com.cashcue.app.ui.components.CashCueToastBanner
import com.cashcue.app.ui.components.PinKeypad
import com.cashcue.app.ui.components.ToastMessage
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.screens.*
import com.cashcue.app.ui.theme.CashCueTheme
import com.cashcue.app.ui.theme.EmeraldPrimary
import com.cashcue.app.ui.theme.HeroObsidianGradient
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
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.background
        ) {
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
                    NavHost(
                        navController = navController,
                        startDestination = "splash",
                        enterTransition = { fadeIn(animationSpec = tween(220)) },
                        exitTransition = { fadeOut(animationSpec = tween(180)) },
                        modifier = Modifier.fillMaxSize()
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
                                onOpenTransactions = { navController.navigate("transactions") { launchSingleTop = true } },
                                onOpenBanks = { navController.navigate("banks") { launchSingleTop = true } },
                                onOpenCategories = { navController.navigate("categories") },
                                onOpenReports = { navController.navigate("reports") { launchSingleTop = true } },
                                onOpenSettings = { navController.navigate("settings") { launchSingleTop = true } }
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

                    if (showBottomBar) {
                        CashCueFloatingNavBar(
                            currentRoute = currentRoute,
                            onNavigate = { route ->
                                navController.navigate(route) { launchSingleTop = true }
                            },
                            modifier = Modifier.align(Alignment.BottomCenter)
                        )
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
    var verifying by remember { mutableStateOf(false) }

    fun triggerBiometric() {
        if (sessionManager.biometricEnabled && BiometricHelper.isBiometricAvailable(activity)) {
            BiometricHelper.authenticate(
                activity = activity,
                onSuccess = onUnlocked,
                onError = { msg -> error = msg }
            )
        }
    }

    fun submitPin() {
        if (pin.length < 4 || verifying) return
        verifying = true
        error = null
        scope.launch {
            try {
                val res = ApiClient.getService(sessionManager).verifyPin(PinVerifyRequest(pin))
                if (res.valid) {
                    onUnlocked()
                } else {
                    error = "Incorrect PIN. Try again."
                    pin = ""
                }
            } catch (e: Exception) {
                error = e.message ?: "Verification failed"
            } finally {
                verifying = false
            }
        }
    }

    LaunchedEffect(Unit) {
        triggerBiometric()
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 32.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(22.dp))
                    .background(HeroObsidianGradient),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Filled.Shield, contentDescription = null, tint = EmeraldPrimary, modifier = Modifier.size(34.dp))
            }
            Spacer(Modifier.height(16.dp))
            Text("CashCue Vault", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(4.dp))
            Text(
                text = if (sessionManager.pinEnabled) "Enter your App PIN to unlock" else "Verify biometrics to continue",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Spacer(Modifier.height(18.dp))

            if (error != null) {
                Text(
                    text = error!!,
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.SemiBold
                )
                Spacer(Modifier.height(10.dp))
            }

            if (sessionManager.pinEnabled) {
                PinKeypad(
                    pinLength = pin.length,
                    showBiometric = sessionManager.biometricEnabled,
                    onDigit = { d ->
                        error = null
                        if (pin.length < 6) pin += d
                    },
                    onBackspace = {
                        if (pin.isNotEmpty()) pin = pin.dropLast(1)
                    },
                    onSubmit = ::submitPin,
                    onBiometricClick = ::triggerBiometric
                )
                if (verifying) {
                    Spacer(Modifier.height(16.dp))
                    CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.5.dp)
                }
            } else if (sessionManager.biometricEnabled) {
                Spacer(Modifier.height(16.dp))
                Button(
                    onClick = ::triggerBiometric,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth().height(54.dp)
                ) {
                    Text("Unlock with Biometrics", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
