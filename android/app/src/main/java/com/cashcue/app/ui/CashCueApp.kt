package com.cashcue.app.ui

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
import com.cashcue.app.ui.screens.*
import com.cashcue.app.ui.theme.CashCueTheme
import kotlinx.coroutines.launch

@Composable
fun CashCueApp(activity: FragmentActivity, sessionManager: SessionManager) {
    var darkTheme by remember { mutableStateOf(sessionManager.darkTheme) }
    var unlocked by remember { mutableStateOf(!sessionManager.pinEnabled && !sessionManager.biometricEnabled) }
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route

    val showBottomBar = currentRoute in listOf(
        "dashboard",
        "banks",
        "reports",
        "settings"
    ) || currentRoute?.startsWith("transactions") == true

    CashCueTheme(darkTheme = darkTheme) {
        if (sessionManager.isLoggedIn() && !unlocked && currentRoute != "splash" && currentRoute != "auth") {
            LockGateScreen(
                activity = activity,
                sessionManager = sessionManager,
                onUnlocked = { unlocked = true }
            )
            return@CashCueTheme
        }

        Scaffold(
            bottomBar = {
                if (showBottomBar) {
                    NavigationBar {
                        NavigationBarItem(
                            selected = currentRoute == "dashboard",
                            onClick = { navController.navigate("dashboard") { launchSingleTop = true } },
                            icon = { Icon(Icons.Filled.Home, contentDescription = "Dashboard") },
                            label = { Text("Home") }
                        )
                        NavigationBarItem(
                            selected = currentRoute?.startsWith("transactions") == true,
                            onClick = { navController.navigate("transactions") { launchSingleTop = true } },
                            icon = { Icon(Icons.Filled.List, contentDescription = "Transactions") },
                            label = { Text("Txns") }
                        )
                        NavigationBarItem(
                            selected = currentRoute == "banks",
                            onClick = { navController.navigate("banks") { launchSingleTop = true } },
                            icon = { Icon(Icons.Filled.AccountBalance, contentDescription = "Banks") },
                            label = { Text("Banks") }
                        )
                        NavigationBarItem(
                            selected = currentRoute == "reports",
                            onClick = { navController.navigate("reports") { launchSingleTop = true } },
                            icon = { Icon(Icons.Filled.BarChart, contentDescription = "Reports") },
                            label = { Text("Reports") }
                        )
                        NavigationBarItem(
                            selected = currentRoute == "settings",
                            onClick = { navController.navigate("settings") { launchSingleTop = true } },
                            icon = { Icon(Icons.Filled.Settings, contentDescription = "Settings") },
                            label = { Text("Settings") }
                        )
                    }
                }
            }
        ) { innerPadding ->
            Box(Modifier.padding(innerPadding)) {
                NavHost(navController = navController, startDestination = "splash") {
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
                            }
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
                            onOpenDetail = { id -> navController.navigate("transaction/$id") }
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
                            onBack = { navController.popBackStack() }
                        )
                    }
                    composable("banks") {
                        BankAccountsScreen(
                            sessionManager = sessionManager,
                            onViewBankTransactions = { bankId ->
                                navController.navigate("transactions?bankId=$bankId")
                            }
                        )
                    }
                    composable("categories") {
                        CategoriesScreen(
                            sessionManager = sessionManager,
                            onBack = { navController.popBackStack() }
                        )
                    }
                    composable("reports") {
                        ReportsScreen(sessionManager = sessionManager)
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
                                navController.navigate("auth") {
                                    popUpTo(0) { inclusive = true }
                                }
                            }
                        )
                    }
                }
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
            Icon(Icons.Filled.Lock, contentDescription = null, modifier = Modifier.size(48.dp))
            Spacer(Modifier.height(12.dp))
            Text("CashCue Locked", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(14.dp))
            if (error != null) {
                Text(error!!, color = MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(8.dp))
            }
            if (sessionManager.pinEnabled) {
                OutlinedTextField(
                    value = pin,
                    onValueChange = { pin = it.filter(Char::isDigit).take(6) },
                    label = { Text("Enter App PIN") },
                    singleLine = true
                )
                Spacer(Modifier.height(12.dp))
                Button(onClick = {
                    scope.launch {
                        try {
                            val res = ApiClient.getService(sessionManager).verifyPin(PinVerifyRequest(pin))
                            if (res.valid) onUnlocked() else error = "Incorrect PIN"
                        } catch (e: Exception) {
                            error = e.message ?: "Verification failed"
                        }
                    }
                }) { Text("Unlock with PIN") }
            }
            if (sessionManager.biometricEnabled) {
                Spacer(Modifier.height(10.dp))
                OutlinedButton(onClick = {
                    BiometricHelper.authenticate(
                        activity = activity,
                        onSuccess = onUnlocked,
                        onError = { error = it }
                    )
                }) { Text("Use Biometric") }
            }
        }
    }
}
