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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.cashcue.app.data.LiveSyncBus
import com.cashcue.app.data.LiveSyncEvent
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.PinVerifyRequest
import com.cashcue.app.data.remote.ApiClient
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
    var unlocked by remember { mutableStateOf(!sessionManager.pinEnabled) }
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

    LaunchedEffect(Unit) {
        LiveSyncBus.events.collect { evt ->
            if (evt.showBanner && evt.amount != null) {
                val isCredit = evt.type == "credit"
                val party = evt.counterparty?.ifBlank { evt.bankName ?: "Bank" } ?: "Bank"
                showToast(
                    text = "${if (isCredit) "+" else "-"}${formatInr(evt.amount)} • $party",
                    type = if (isCredit) ToastType.SUCCESS else ToastType.INFO
                )
            }
        }
    }

    LaunchedEffect(sessionManager.isLoggedIn(), unlocked, currentRoute) {
        if (!sessionManager.isLoggedIn() || !unlocked || currentRoute == "splash" || currentRoute == "auth") {
            return@LaunchedEffect
        }
        var lastVersion: String? = null
        var lastCount = -1
        while (true) {
            try {
                val res = ApiClient.getService(sessionManager).getSyncVersion()
                if (lastVersion != null && res.version != lastVersion) {
                    val latest = res.latestTransaction
                    val increased = res.count > lastCount
                    LiveSyncBus.emit(
                        LiveSyncEvent(
                            transactionId = latest?.id,
                            type = latest?.type,
                            amount = latest?.amount,
                            counterparty = latest?.counterparty,
                            bankName = latest?.bankName,
                            showBanner = increased && latest != null
                        )
                    )
                }
                lastVersion = res.version
                lastCount = res.count
            } catch (_: Exception) {
                // Ignore transient polling failures
            }
            delay(6000)
        }
    }

    CashCueTheme(darkTheme = darkTheme) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.background
        ) {
            Box(Modifier.fillMaxSize()) {
                if (sessionManager.isLoggedIn() && !unlocked && currentRoute != "splash" && currentRoute != "auth") {
                    LockGateScreen(
                        sessionManager = sessionManager,
                        onUnlocked = {
                            unlocked = true
                            showToast("CashCue unlocked", ToastType.SUCCESS)
                        },
                        onSignOut = {
                            sessionManager.clearAuth()
                            unlocked = true
                            navController.navigate("auth") {
                                popUpTo(0) { inclusive = true }
                            }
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
                                    sessionManager.pinEnabled = user.pinEnabled
                                    if (user.profilePhoto.isNotBlank()) {
                                        sessionManager.profilePhoto = user.profilePhoto
                                    }
                                    // Immediately trigger 4-digit security PIN gate after login if PIN is enabled
                                    unlocked = !user.pinEnabled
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
    sessionManager: SessionManager,
    onUnlocked: () -> Unit,
    onSignOut: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var verifying by remember { mutableStateOf(false) }

    fun submitPin(candidate: String = pin) {
        if (candidate.length != 4 || verifying) return
        verifying = true
        error = null
        scope.launch {
            try {
                val res = ApiClient.getService(sessionManager).verifyPin(PinVerifyRequest(candidate))
                if (res.valid) {
                    onUnlocked()
                } else {
                    error = "Incorrect 4-digit PIN. Try again."
                    pin = ""
                }
            } catch (e: Exception) {
                error = e.message ?: "Verification failed"
                pin = ""
            } finally {
                verifying = false
            }
        }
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
                text = "Enter your 4-digit PIN to continue",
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

            PinKeypad(
                pinLength = pin.length,
                maxDigits = 4,
                onDigit = { d ->
                    error = null
                    if (pin.length < 4) {
                        val next = pin + d
                        pin = next
                        if (next.length == 4) {
                            submitPin(next)
                        }
                    }
                },
                onBackspace = {
                    if (pin.isNotEmpty()) pin = pin.dropLast(1)
                },
                onClear = {
                    error = null
                    pin = ""
                },
                onSubmit = { submitPin(pin) }
            )

            if (verifying) {
                Spacer(Modifier.height(14.dp))
                CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.5.dp)
            }

            Spacer(Modifier.height(20.dp))
            TextButton(onClick = onSignOut) {
                Text("Sign Out", fontWeight = FontWeight.SemiBold)
            }
        }
    }
}
