package com.cashcue.app.ui

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
import com.cashcue.app.ui.screens.*
import com.cashcue.app.ui.theme.CashCueTheme
import kotlinx.coroutines.launch

@Composable
fun CashCueApp(activity: FragmentActivity) {
    val sessionManager = remember { SessionManager(activity.applicationContext) }
    var darkTheme by remember { mutableStateOf(sessionManager.isDarkTheme) }
    var isLocked by remember { mutableStateOf(false) }

    CashCueTheme(darkTheme = darkTheme) {
        val navController = rememberNavController()
        val navBackStackEntry by navController.currentBackStackEntryAsState()
        val currentRoute = navBackStackEntry?.destination?.route

        val bottomRoutes = setOf("dashboard", "transactions", "banks", "reports", "settings")
        val showBottomBar = currentRoute?.substringBefore("?") in bottomRoutes && !isLocked

        Scaffold(
            bottomBar = {
                if (showBottomBar) {
                    NavigationBar {
                        val items = listOf(
                            Triple("dashboard", "Home", Icons.Default.Home),
                            Triple("transactions", "Txns", Icons.Default.List),
                            Triple("banks", "Banks", Icons.Default.AccountBalance),
                            Triple("reports", "Reports", Icons.Default.BarChart),
                            Triple("settings", "Settings", Icons.Default.Settings)
                        )
                        items.forEach { (route, label, icon) ->
                            val selected = currentRoute?.substringBefore("?") == route
                            NavigationBarItem(
                                selected = selected,
                                onClick = {
                                    navController.navigate(route) {
                                        launchSingleTop = true
                                    }
                                },
                                icon = { Icon(icon, contentDescription = label) },
                                label = { Text(label) }
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Box(modifier = Modifier.padding(innerPadding)) {
                if (isLocked) {
                    AppLockOverlay(
                        activity = activity,
                        sessionManager = sessionManager,
                        onUnlocked = { isLocked = false },
                        onLogout = {
                            sessionManager.clearSession()
                            isLocked = false
                            navController.navigate("auth") {
                                popUpTo(0) { inclusive = true }
                            }
                        }
                    )
                } else {
                    NavHost(navController = navController, startDestination = "splash") {
                        composable("splash") {
                            SplashScreen(
                                sessionManager = sessionManager,
                                onNavigate = { route, requireLock ->
                                    isLocked = requireLock
                                    navController.navigate(route) {
                                        popUpTo("splash") { inclusive = true }
                                    }
                                }
                            )
                        }
                        composable("auth") {
                            AuthScreen(
                                sessionManager = sessionManager,
                                onAuthenticated = { themeFromServer ->
                                    darkTheme = themeFromServer == "dark"
                                    sessionManager.isDarkTheme = darkTheme
                                    navController.navigate("dashboard") {
                                        popUpTo("auth") { inclusive = true }
                                    }
                                }
                            )
                        }
                        composable("dashboard") {
                            DashboardScreen(
                                sessionManager = sessionManager,
                                onOpenTransaction = { txId ->
                                    navController.navigate("transaction_detail/$txId")
                                },
                                onOpenCategories = {
                                    navController.navigate("categories")
                                },
                                onOpenTransactions = {
                                    navController.navigate("transactions")
                                }
                            )
                        }
                        composable(
                            route = "transactions?bankId={bankId}",
                            arguments = listOf(
                                navArgument("bankId") {
                                    type = NavType.IntType
                                    defaultValue = -1
                                }
                            )
                        ) { entry ->
                            val bankIdArg = entry.arguments?.getInt("bankId") ?: -1
                            TransactionsScreen(
                                sessionManager = sessionManager,
                                initialBankId = if (bankIdArg > 0) bankIdArg else null,
                                onOpenTransaction = { txId ->
                                    navController.navigate("transaction_detail/$txId")
                                }
                            )
                        }
                        composable(
                            route = "transaction_detail/{txId}",
                            arguments = listOf(navArgument("txId") { type = NavType.IntType })
                        ) { entry ->
                            val txId = entry.arguments?.getInt("txId") ?: 0
                            TransactionDetailScreen(
                                sessionManager = sessionManager,
                                transactionId = txId,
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
                            ReportsScreen(
                                activity = activity,
                                sessionManager = sessionManager
                            )
                        }
                        composable("settings") {
                            SettingsScreen(
                                activity = activity,
                                sessionManager = sessionManager,
                                darkTheme = darkTheme,
                                onThemeChanged = { isDark ->
                                    darkTheme = isDark
                                    sessionManager.isDarkTheme = isDark
                                },
                                onOpenCategories = { navController.navigate("categories") },
                                onLockNow = {
                                    if (sessionManager.pinEnabled) isLocked = true
                                },
                                onLogout = {
                                    sessionManager.clearSession()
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
}

@Composable
private fun AppLockOverlay(
    activity: FragmentActivity,
    sessionManager: SessionManager,
    onUnlocked: () -> Unit,
    onLogout: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        if (sessionManager.biometricEnabled && BiometricHelper.canAuthenticate(activity)) {
            BiometricHelper.authenticate(
                activity = activity,
                onSuccess = onUnlocked,
                onError = { /* Fallback to PIN */ }
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(
            imageVector = Icons.Default.Lock,
            contentDescription = null,
            modifier = Modifier.size(56.dp),
            tint = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(12.dp))
        Text("CashCue Locked", style = MaterialTheme.typography.headlineSmall)
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            "Enter your App PIN or use biometrics to unlock",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(20.dp))

        OutlinedTextField(
            value = pin,
            onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) pin = it },
            label = { Text("App PIN") },
            visualTransformation = PasswordVisualTransformation(),
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        error?.let {
            Spacer(modifier = Modifier.height(8.dp))
            Text(it, color = MaterialTheme.colorScheme.error)
        }
        Spacer(modifier = Modifier.height(16.dp))
        Button(
            onClick = {
                scope.launch {
                    loading = true
                    error = null
                    try {
                        val res = ApiClient.create(sessionManager).verifyPin(PinVerifyRequest(pin))
                        if (res.valid) onUnlocked() else error = "Incorrect PIN"
                    } catch (e: Exception) {
                        error = e.message ?: "Verification failed"
                    } finally {
                        loading = false
                    }
                }
            },
            enabled = !loading && pin.length >= 4,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(if (loading) "Verifying..." else "Unlock")
        }

        if (sessionManager.biometricEnabled && BiometricHelper.canAuthenticate(activity)) {
            Spacer(modifier = Modifier.height(8.dp))
            OutlinedButton(
                onClick = {
                    BiometricHelper.authenticate(
                        activity = activity,
                        onSuccess = onUnlocked,
                        onError = { msg -> error = msg }
                    )
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.Fingerprint, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Use Biometric")
            }
        }

        Spacer(modifier = Modifier.height(8.dp))
        TextButton(onClick = onLogout) {
            Text("Sign Out")
        }
    }
}
