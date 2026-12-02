package com.cashcue.app.ui

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BatteryChargingFull
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.cashcue.app.data.LiveSyncBus
import com.cashcue.app.data.LiveSyncEvent
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.PinUpdateRequest
import com.cashcue.app.data.model.PinVerifyRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.service.SyncScheduler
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
import retrofit2.HttpException

@Composable
fun CashCueApp(activity: FragmentActivity, sessionManager: SessionManager) {
    var darkTheme by remember { mutableStateOf(sessionManager.darkTheme) }
    var loggedInState by remember { mutableStateOf(sessionManager.isLoggedIn()) }
    var pinEnabledState by remember { mutableStateOf(sessionManager.pinEnabled) }
    var autoLockSeconds by remember { mutableStateOf(sessionManager.autoLockSeconds) }
    var unlocked by remember { mutableStateOf(!sessionManager.pinEnabled) }
    var lockReason by remember { mutableStateOf("startup") }
    var lastInteractionMs by remember { mutableStateOf(System.currentTimeMillis()) }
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

    // Refresh account security flags (PIN status, auto-lock timeout, user name)
    LaunchedEffect(loggedInState) {
        if (loggedInState) {
            try {
                val me = ApiClient.getService(sessionManager).me().user
                sessionManager.pinEnabled = me.pinEnabled
                sessionManager.autoLockSeconds = me.autoLockSeconds
                sessionManager.userName = me.fullName
                pinEnabledState = me.pinEnabled
                autoLockSeconds = me.autoLockSeconds
                if (!me.pinEnabled) {
                    unlocked = false
                }
                SyncScheduler.ensureWatchdogScheduled(activity.applicationContext)
                BankNotificationListenerService.ensureListenerBound(
                    activity.applicationContext,
                    allowComponentToggle = true
                )
                BankNotificationListenerService.refreshTokenIfNeeded(activity.applicationContext)
                BankNotificationListenerService.flushPending(activity.applicationContext)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    BankNotificationListenerService.isNotificationServiceEnabled(activity.applicationContext) &&
                    ContextCompat.checkSelfPermission(
                        activity,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) != PackageManager.PERMISSION_GRANTED
                ) {
                    ActivityCompat.requestPermissions(
                        activity,
                        arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                        1001
                    )
                }
            } catch (e: HttpException) {
                if (e.code() == 401) {
                    sessionManager.clearAuth()
                    loggedInState = false
                    pinEnabledState = false
                    unlocked = true
                    showToast("Session expired — please sign in again to sync payments", ToastType.ERROR)
                    navController.navigate("auth") {
                        popUpTo(0) { inclusive = true }
                    }
                }
            } catch (_: Exception) {
                // Keep cached local security prefs offline
            }
        }
    }

    // Lock cleanly if app was backgrounded longer than autoLockSeconds
    DisposableEffect(activity, loggedInState, pinEnabledState, autoLockSeconds) {
        val observer = LifecycleEventObserver { _, event ->
            if (!loggedInState || !pinEnabledState || autoLockSeconds <= 0) return@LifecycleEventObserver
            if (event == Lifecycle.Event.ON_RESUME && unlocked) {
                val idleMs = System.currentTimeMillis() - lastInteractionMs
                if (idleMs >= autoLockSeconds * 1000L) {
                    lockReason = "inactivity"
                    unlocked = false
                }
            }
        }
        activity.lifecycle.addObserver(observer)
        onDispose { activity.lifecycle.removeObserver(observer) }
    }

    // Inactivity 1-second monitor (default 60 seconds)
    LaunchedEffect(loggedInState, pinEnabledState, unlocked, autoLockSeconds, currentRoute) {
        if (!loggedInState || !pinEnabledState || !unlocked || autoLockSeconds <= 0) return@LaunchedEffect
        if (currentRoute == "splash" || currentRoute == "auth") return@LaunchedEffect
        lastInteractionMs = System.currentTimeMillis()
        while (true) {
            delay(1000)
            val elapsed = System.currentTimeMillis() - lastInteractionMs
            if (elapsed >= autoLockSeconds * 1000L) {
                lockReason = "inactivity"
                unlocked = false
                break
            }
        }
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

    LaunchedEffect(loggedInState, pinEnabledState, unlocked, currentRoute) {
        if (!loggedInState || !pinEnabledState || !unlocked || currentRoute == "splash" || currentRoute == "auth") {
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

    val needsPinSetup = loggedInState && !pinEnabledState
    val showVaultGate = loggedInState && currentRoute != "splash" && currentRoute != "auth" && (needsPinSetup || !unlocked)

    // Unified Auto-Tracking Setup Modal state (shown once after unlock if setup is incomplete)
    var setupDismissed by remember { mutableStateOf(sessionManager.setupPromptDismissed) }
    var setupNotifEnabled by remember {
        mutableStateOf(BankNotificationListenerService.isNotificationServiceEnabled(activity.applicationContext))
    }
    var setupBatteryUnrestricted by remember {
        mutableStateOf(BankNotificationListenerService.isIgnoringBatteryOptimizations(activity.applicationContext))
    }
    var setupTriedNotif by remember { mutableStateOf(false) }
    var autoTriggerBatteryAfterNotif by remember { mutableStateOf(false) }

    val resumeScope = rememberCoroutineScope()
    DisposableEffect(activity, loggedInState, showVaultGate, currentRoute) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME && loggedInState && !showVaultGate) {
                SyncScheduler.ensureWatchdogScheduled(activity.applicationContext)
                val nowNotif = BankNotificationListenerService.ensureListenerBound(
                    activity.applicationContext,
                    allowComponentToggle = true
                )
                val nowBattery = BankNotificationListenerService.isIgnoringBatteryOptimizations(activity.applicationContext)
                val justGrantedNotif = !setupNotifEnabled && nowNotif
                setupNotifEnabled = nowNotif
                setupBatteryUnrestricted = nowBattery

                resumeScope.launch {
                    BankNotificationListenerService.refreshTokenIfNeeded(activity.applicationContext)
                    BankNotificationListenerService.flushPending(activity.applicationContext)
                }

                if (justGrantedNotif && !nowBattery && autoTriggerBatteryAfterNotif) {
                    autoTriggerBatteryAfterNotif = false
                    BankNotificationListenerService.openBatteryOptimizationSettings(activity)
                } else if (nowNotif && nowBattery && (setupTriedNotif || autoTriggerBatteryAfterNotif)) {
                    setupTriedNotif = false
                    autoTriggerBatteryAfterNotif = false
                    showToast("24/7 Auto-Sync is now live!", ToastType.SUCCESS)
                }
            }
        }
        activity.lifecycle.addObserver(observer)
        onDispose { activity.lifecycle.removeObserver(observer) }
    }

    val showAutoSetupModal = loggedInState &&
        !showVaultGate &&
        currentRoute == "dashboard" &&
        !setupDismissed &&
        (!setupNotifEnabled || !setupBatteryUnrestricted)

    CashCueTheme(darkTheme = darkTheme) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.background
        ) {
            Box(
                Modifier
                    .fillMaxSize()
                    .pointerInput(loggedInState, unlocked) {
                        awaitPointerEventScope {
                            while (true) {
                                awaitPointerEvent(PointerEventPass.Initial)
                                lastInteractionMs = System.currentTimeMillis()
                            }
                        }
                    }
            ) {
                if (showVaultGate) {
                    if (needsPinSetup) {
                        PinSetupScreen(
                            sessionManager = sessionManager,
                            onPinConfigured = {
                                pinEnabledState = true
                                sessionManager.pinEnabled = true
                                lastInteractionMs = System.currentTimeMillis()
                                lockReason = "startup"
                                unlocked = true
                                showToast("4-Digit PIN configured! Use it to unlock next time.", ToastType.SUCCESS)
                            },
                            onSignOut = {
                                sessionManager.clearAuth()
                                loggedInState = false
                                pinEnabledState = false
                                unlocked = true
                                navController.navigate("auth") {
                                    popUpTo(0) { inclusive = true }
                                }
                            }
                        )
                    } else {
                        LockGateScreen(
                            sessionManager = sessionManager,
                            lockReason = lockReason,
                            autoLockSeconds = autoLockSeconds,
                            onUnlocked = {
                                lastInteractionMs = System.currentTimeMillis()
                                lockReason = "startup"
                                unlocked = true
                                showToast("CashCue unlocked", ToastType.SUCCESS)
                            },
                            onSignOut = {
                                sessionManager.clearAuth()
                                loggedInState = false
                                pinEnabledState = false
                                unlocked = true
                                navController.navigate("auth") {
                                    popUpTo(0) { inclusive = true }
                                }
                            }
                        )
                    }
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
                                    loggedInState = true
                                    darkTheme = user.theme == "dark"
                                    pinEnabledState = user.pinEnabled
                                    autoLockSeconds = user.autoLockSeconds
                                    sessionManager.pinEnabled = user.pinEnabled
                                    sessionManager.autoLockSeconds = user.autoLockSeconds
                                    sessionManager.userName = user.fullName
                                    if (user.profilePhoto.isNotBlank()) {
                                        sessionManager.profilePhoto = user.profilePhoto
                                    }
                                    lastInteractionMs = System.currentTimeMillis()
                                    lockReason = "startup"
                                    // Prompt 4-digit PIN gate (returning user) or 4-digit PIN creation (new user)
                                    unlocked = false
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
                                onAutoLockChanged = { secs ->
                                    autoLockSeconds = secs
                                    sessionManager.autoLockSeconds = secs
                                    lastInteractionMs = System.currentTimeMillis()
                                },
                                onLogout = {
                                    sessionManager.clearAuth()
                                    loggedInState = false
                                    pinEnabledState = false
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

                if (showAutoSetupModal) {
                    AutoTrackingSetupDialog(
                        notifEnabled = setupNotifEnabled,
                        batteryUnrestricted = setupBatteryUnrestricted,
                        showRestrictedHint = setupTriedNotif && !setupNotifEnabled && Build.VERSION.SDK_INT >= 33,
                        onAllowClick = {
                            if (!setupNotifEnabled) {
                                setupTriedNotif = true
                                autoTriggerBatteryAfterNotif = true
                                BankNotificationListenerService.openNotificationAccessSettings(activity)
                            } else if (!setupBatteryUnrestricted) {
                                BankNotificationListenerService.openBatteryOptimizationSettings(activity)
                            }
                        },
                        onOpenAppInfo = {
                            BankNotificationListenerService.openAppInfoSettings(activity)
                        },
                        onDontAllow = {
                            setupDismissed = true
                            sessionManager.setupPromptDismissed = true
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun AutoTrackingSetupDialog(
    notifEnabled: Boolean,
    batteryUnrestricted: Boolean,
    showRestrictedHint: Boolean,
    onAllowClick: () -> Unit,
    onOpenAppInfo: () -> Unit,
    onDontAllow: () -> Unit
) {
    Dialog(
        onDismissRequest = onDontAllow,
        properties = DialogProperties(dismissOnBackPress = true, dismissOnClickOutside = false)
    ) {
        Surface(
            shape = RoundedCornerShape(26.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            tonalElevation = 8.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(22.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .size(60.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(HeroObsidianGradient),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        Icons.Filled.NotificationsActive,
                        contentDescription = null,
                        tint = EmeraldPrimary,
                        modifier = Modifier.size(30.dp)
                    )
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = "Allow Automatic Payment Tracking?",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.ExtraBold,
                        textAlign = TextAlign.Center
                    )
                    Text(
                        text = "CashCue reads only bank & UPI alerts on-device to record payments automatically. Personal chats & OTPs are ignored.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center
                    )
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    SetupStepRow(
                        title = "1. Notification Access",
                        subtitle = if (notifEnabled) "Granted & active" else "Read bank & UPI payment alerts",
                        completed = notifEnabled,
                        icon = Icons.Filled.NotificationsActive
                    )
                    SetupStepRow(
                        title = "2. Background Sync",
                        subtitle = if (batteryUnrestricted) "Unrestricted background sync" else "Keep tracking active when screen is off",
                        completed = batteryUnrestricted,
                        icon = Icons.Filled.BatteryChargingFull
                    )
                }

                if (showRestrictedHint) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = Color(0xFFF59E0B).copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, Color(0xFFF59E0B).copy(alpha = 0.35f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "Toggle blocked on Android 13+? Tap below → ⋮ menu → Allow restricted settings, then retry.",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            OutlinedButton(
                                onClick = onOpenAppInfo,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Open App Info (Restricted Settings)", fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onDontAllow,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).height(48.dp)
                    ) {
                        Text("Don't Allow", fontWeight = FontWeight.SemiBold)
                    }
                    Button(
                        onClick = onAllowClick,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1.35f).height(48.dp)
                    ) {
                        Text(
                            text = if (!notifEnabled) "Allow" else "Allow Sync",
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SetupStepRow(
    title: String,
    subtitle: String,
    completed: Boolean,
    icon: androidx.compose.ui.graphics.vector.ImageVector
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(CircleShape)
                .background(
                    if (completed) EmeraldPrimary.copy(alpha = 0.18f)
                    else MaterialTheme.colorScheme.surface
                ),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = if (completed) Icons.Filled.CheckCircle else icon,
                contentDescription = null,
                tint = if (completed) EmeraldPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(18.dp)
            )
        }
        Column(Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.labelSmall,
                color = if (completed) EmeraldPrimary else MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun PinSetupScreen(
    sessionManager: SessionManager,
    onPinConfigured: () -> Unit,
    onSignOut: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var firstPin by remember { mutableStateOf<String?>(null) }
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    fun handleFourDigits(candidate: String) {
        if (candidate.length != 4 || saving) return
        val first = firstPin
        if (first == null) {
            firstPin = candidate
            pin = ""
            error = null
            return
        }
        if (candidate != first) {
            error = "PINs did not match. Please enter 4 digits again."
            firstPin = null
            pin = ""
            return
        }
        saving = true
        error = null
        scope.launch {
            try {
                ApiClient.getService(sessionManager).updatePin(PinUpdateRequest(enabled = true, pin = candidate))
                onPinConfigured()
            } catch (e: Exception) {
                error = e.message ?: "Could not save Security PIN"
                pin = ""
            } finally {
                saving = false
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
                Icon(Icons.Filled.Key, contentDescription = null, tint = EmeraldPrimary, modifier = Modifier.size(34.dp))
            }
            Spacer(Modifier.height(16.dp))
            Text(
                text = if (firstPin == null) "Create 4-Digit Vault PIN" else "Confirm 4-Digit PIN",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.ExtraBold
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = if (firstPin == null) {
                    "Set this once — next time you only need this PIN to unlock CashCue."
                } else {
                    "Re-enter the same 4 digits to finish setup"
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
            )

            Spacer(Modifier.height(18.dp))

            if (error != null) {
                Text(
                    text = error!!,
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(10.dp))
            }

            PinKeypad(
                pinLength = pin.length,
                maxDigits = 4,
                onDigit = { d ->
                    error = null
                    if (pin.length < 4 && !saving) {
                        val next = pin + d
                        pin = next
                        if (next.length == 4) {
                            handleFourDigits(next)
                        }
                    }
                },
                onBackspace = { if (pin.isNotEmpty()) pin = pin.dropLast(1) },
                onClear = {
                    error = null
                    pin = ""
                },
                onSubmit = { handleFourDigits(pin) }
            )

            if (saving) {
                Spacer(Modifier.height(14.dp))
                CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.5.dp)
            }

            Spacer(Modifier.height(20.dp))
            TextButton(onClick = onSignOut) {
                Text("Cancel & Sign Out", fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun LockGateScreen(
    sessionManager: SessionManager,
    lockReason: String,
    autoLockSeconds: Int,
    onUnlocked: () -> Unit,
    onSignOut: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var verifying by remember { mutableStateOf(false) }

    val firstName = sessionManager.userName.split(" ").firstOrNull().orEmpty().ifBlank { "Tracker" }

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
                    val left = res.attemptsRemaining?.let { " ($it attempts left)" } ?: ""
                    error = "Incorrect 4-digit PIN.$left"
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
            Text(
                text = if (lockReason == "inactivity") "Session Auto-Locked" else "Welcome back, $firstName",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.ExtraBold
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = if (lockReason == "inactivity") {
                    "Auto-locked after ${autoLockSeconds}s of inactivity. Enter 4-digit PIN."
                } else {
                    "Enter your 4-digit PIN to unlock CashCue"
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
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
                Text("Switch Account / Use Email & Password", fontWeight = FontWeight.SemiBold)
            }
        }
    }
}
