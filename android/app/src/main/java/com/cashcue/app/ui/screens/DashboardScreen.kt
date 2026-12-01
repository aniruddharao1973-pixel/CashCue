package com.cashcue.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.TrendingDown
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.cashcue.app.data.LiveSyncBus
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.DashboardSummary
import com.cashcue.app.data.model.InsightsResponse
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.ui.components.CashflowBarCanvas
import com.cashcue.app.ui.components.ChartBarPoint
import com.cashcue.app.ui.components.DashboardSkeleton
import com.cashcue.app.ui.components.EmptyStateCard
import com.cashcue.app.ui.components.ProfileAvatar
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.TransactionFeedRow
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.CreditGreenBright
import com.cashcue.app.ui.theme.CyanPulse
import com.cashcue.app.ui.theme.DebitRedBright
import com.cashcue.app.ui.theme.EmeraldPrimary
import com.cashcue.app.ui.theme.HeroObsidianGradient
import com.cashcue.app.ui.theme.WarningAmber
import kotlinx.coroutines.launch

@Composable
fun DashboardScreen(
    sessionManager: SessionManager,
    onOpenTransaction: (Int) -> Unit,
    onOpenTransactions: () -> Unit = {},
    onOpenBanks: () -> Unit = {},
    onOpenCategories: () -> Unit,
    onOpenReports: () -> Unit = {},
    onOpenSettings: () -> Unit = {}
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var summary by remember { mutableStateOf<DashboardSummary?>(null) }
    var insights by remember { mutableStateOf<InsightsResponse?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var selectedPeriod by remember { mutableStateOf("all") } // all | month | today
    var showWrapped by remember { mutableStateOf(false) }
    var notifEnabled by remember {
        mutableStateOf(BankNotificationListenerService.isNotificationServiceEnabled(context))
    }
    var listenerBound by remember { mutableStateOf(sessionManager.listenerConnected) }
    var pendingCount by remember { mutableStateOf(sessionManager.getPendingNotifications().size) }
    var userName by remember { mutableStateOf("CashCue") }
    var userPhoto by remember { mutableStateOf(sessionManager.profilePhoto) }

    fun load(silent: Boolean = false) {
        notifEnabled = BankNotificationListenerService.ensureListenerBound(context)
        listenerBound = sessionManager.listenerConnected
        pendingCount = sessionManager.getPendingNotifications().size
        scope.launch {
            if (!silent && summary == null) loading = true
            error = null
            try {
                BankNotificationListenerService.flushPending(context)
                listenerBound = sessionManager.listenerConnected
                pendingCount = sessionManager.getPendingNotifications().size
                val api = ApiClient.getService(sessionManager)
                summary = api.getDashboard()
                try {
                    insights = api.getInsights()
                } catch (_: Exception) {}
                try {
                    val me = api.me().user
                    userName = me.fullName.ifBlank { "CashCue" }
                    if (me.profilePhoto.isNotBlank()) {
                        userPhoto = me.profilePhoto
                        sessionManager.profilePhoto = me.profilePhoto
                    }
                } catch (_: Exception) {}
            } catch (e: Exception) {
                if (!silent) error = e.message ?: "Failed to load dashboard"
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    LaunchedEffect(Unit) {
        LiveSyncBus.events.collect {
            load(silent = true)
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                load(silent = true)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "CashCue",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.ExtraBold
                )
                val syncHealthy = notifEnabled && listenerBound && pendingCount == 0
                val syncLabel = when {
                    !notifEnabled -> "Enable Notification Sync"
                    pendingCount > 0 -> "$pendingCount Queued • Tap to Sync"
                    !listenerBound -> "Reconnecting Listener..."
                    else -> "Auto-Sync Live"
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(
                            if (syncHealthy) CreditGreenBright.copy(alpha = 0.14f)
                            else WarningAmber.copy(alpha = 0.15f)
                        )
                        .clickable { onOpenSettings() }
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Icon(
                        imageVector = if (syncHealthy) Icons.Filled.NotificationsActive else Icons.Filled.Notifications,
                        contentDescription = null,
                        tint = if (syncHealthy) CreditGreenBright else WarningAmber,
                        modifier = Modifier.size(13.dp)
                    )
                    Text(
                        text = syncLabel,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = if (syncHealthy) CreditGreenBright else WarningAmber
                    )
                }
            }

            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    modifier = Modifier.size(40.dp).clip(CircleShape).clickable { onOpenCategories() }
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Filled.Category, contentDescription = "Categories", modifier = Modifier.size(19.dp))
                    }
                }
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    modifier = Modifier.size(40.dp).clip(CircleShape).clickable { load() }
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Filled.Refresh, contentDescription = "Refresh", modifier = Modifier.size(19.dp))
                    }
                }
                ProfileAvatar(
                    name = userName,
                    photoBase64 = userPhoto,
                    size = 40.dp,
                    onClick = onOpenSettings
                )
            }
        }

        if (loading && summary == null) {
            DashboardSkeleton()
            return
        }

        val data = summary
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 112.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (error != null) {
                item {
                    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)) {
                        Text(
                            error!!,
                            color = MaterialTheme.colorScheme.onErrorContainer,
                            modifier = Modifier.padding(12.dp)
                        )
                    }
                }
            }

            if (data != null) {
                val periodIncome = when (selectedPeriod) {
                    "today" -> data.todayIncome
                    "month" -> data.monthlyIncome
                    else -> data.totalIncome
                }
                val periodExpense = when (selectedPeriod) {
                    "today" -> data.todayExpenses
                    "month" -> data.monthlyExpenses
                    else -> data.totalExpenses
                }
                val periodNet = if (selectedPeriod == "all") data.netBalance else periodIncome - periodExpense
                val flowSum = (periodIncome + periodExpense).coerceAtLeast(1.0)
                val inFraction = (periodIncome / flowSum).toFloat().coerceIn(0f, 1f)

                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(24.dp))
                            .background(HeroObsidianGradient)
                            .border(1.dp, EmeraldPrimary.copy(alpha = 0.28f), RoundedCornerShape(24.dp))
                            .padding(20.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = when (selectedPeriod) {
                                        "today" -> "TODAY NET FLOW"
                                        "month" -> "MONTHLY NET FLOW"
                                        else -> "NET TRACKED BALANCE"
                                    },
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color(0xFF6EE7B7),
                                    fontWeight = FontWeight.Bold
                                )

                                Row(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(50))
                                        .background(Color.White.copy(alpha = 0.08f))
                                        .padding(3.dp),
                                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    listOf("all" to "All", "month" to "Month", "today" to "Today").forEach { (key, label) ->
                                        val active = selectedPeriod == key
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(50))
                                                .background(if (active) EmeraldPrimary else Color.Transparent)
                                                .clickable { selectedPeriod = key }
                                                .padding(horizontal = 10.dp, vertical = 4.dp)
                                        ) {
                                            Text(
                                                text = label,
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.Bold,
                                                color = if (active) Color(0xFF022C22) else Color.White.copy(alpha = 0.72f)
                                            )
                                        }
                                    }
                                }
                            }

                            Text(
                                text = formatInr(periodNet),
                                style = MaterialTheme.typography.headlineLarge,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )

                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(Color.White.copy(alpha = 0.08f))
                                        .padding(11.dp)
                                ) {
                                    Column {
                                        Text("Inflow", style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.7f))
                                        Text("+${formatInr(periodIncome)}", color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold)
                                    }
                                }
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(Color.White.copy(alpha = 0.08f))
                                        .padding(11.dp)
                                ) {
                                    Column {
                                        Text("Outflow", style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.7f))
                                        Text("-${formatInr(periodExpense)}", color = Color(0xFFFDA4AF), fontWeight = FontWeight.Bold)
                                    }
                                }
                            }

                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(7.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(Color(0xFFFB7185))
                            ) {
                                if (inFraction > 0f) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth(inFraction)
                                            .fillMaxHeight()
                                            .clip(RoundedCornerShape(50))
                                            .background(EmeraldPrimary)
                                    )
                                }
                            }
                        }
                    }
                }

                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        item { QuickActionChip("Ledger", Icons.Filled.SwapHoriz, onOpenTransactions) }
                        item { QuickActionChip("Bank Cards", Icons.Filled.AccountBalance, onOpenBanks) }
                        item { QuickActionChip("Categories", Icons.Filled.Category, onOpenCategories) }
                        item { QuickActionChip("Analytics", Icons.Filled.BarChart, onOpenReports) }
                    }
                }

                val topAlert = insights?.unusualAlerts?.firstOrNull()
                if (topAlert != null) {
                    item {
                        Card(
                            shape = RoundedCornerShape(18.dp),
                            colors = CardDefaults.cardColors(containerColor = WarningAmber.copy(alpha = 0.14f)),
                            border = BorderStroke(1.dp, WarningAmber.copy(alpha = 0.35f)),
                            modifier = Modifier.fillMaxWidth().clickable { onOpenReports() }
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Icon(Icons.Filled.Warning, contentDescription = null, tint = WarningAmber)
                                Column(Modifier.weight(1f)) {
                                    Text("${topAlert.title} (${topAlert.ratioLabel})", fontWeight = FontWeight.Bold)
                                    Text(topAlert.message, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                        }
                    }
                }

                val wrappedData = insights?.wrapped
                if (wrappedData != null) {
                    item {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(20.dp))
                                .background(Brush.linearGradient(listOf(Color(0xFF064E3B), Color(0xFF0E7490))))
                                .clickable { showWrapped = true }
                                .padding(16.dp)
                        ) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Icon(Icons.Filled.AutoAwesome, contentDescription = null, tint = Color(0xFF6EE7B7), modifier = Modifier.size(16.dp))
                                        Text("MONTHLY WRAPPED • ${wrappedData.monthLabel.uppercase()}", style = MaterialTheme.typography.labelSmall, color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold)
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        "${wrappedData.persona.emoji} ${wrappedData.persona.title}",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = Color.White
                                    )
                                }
                                StatusPill(
                                    text = "View Story",
                                    containerColor = Color.White.copy(alpha = 0.2f),
                                    contentColor = Color.White
                                )
                            }
                        }
                    }
                }

                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        KpiTile("Today In", formatInr(data.todayIncome), CreditGreenBright, Icons.Filled.TrendingUp, Modifier.weight(1f))
                        KpiTile("Today Out", formatInr(data.todayExpenses), DebitRedBright, Icons.Filled.TrendingDown, Modifier.weight(1f))
                    }
                }

                item {
                    Card(
                        shape = RoundedCornerShape(20.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(Modifier.padding(16.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Cashflow Velocity", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text("6 Months", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Spacer(Modifier.height(12.dp))
                            CashflowBarCanvas(
                                points = data.monthlyChart.map {
                                    ChartBarPoint(label = it.label, income = it.income, expense = it.expense)
                                }
                            )
                        }
                    }
                }

                item {
                    Row(
                        Modifier.fillMaxWidth().padding(top = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "Recent Activity",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "View All",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.clickable { onOpenTransactions() }
                        )
                    }
                }

                if (data.recentTransactions.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Filled.AccountBalanceWallet,
                            title = "No transactions yet",
                            subtitle = "Make a UPI payment or add a manual entry to see live activity here."
                        )
                    }
                } else {
                    item {
                        Card(
                            shape = RoundedCornerShape(20.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(max = 360.dp)
                                    .verticalScroll(rememberScrollState())
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                data.recentTransactions.forEach { tx ->
                                    TransactionFeedRow(
                                        tx = tx,
                                        onClick = { onOpenTransaction(tx.id) }
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showWrapped && insights?.wrapped != null) {
        FinanceWrappedDialog(
            wrapped = insights!!.wrapped,
            onDismiss = { showWrapped = false }
        )
    }
}

@Composable
private fun QuickActionChip(
    label: String,
    icon: ImageVector,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.clip(RoundedCornerShape(14.dp)).clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(17.dp))
            Text(label, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun KpiTile(
    title: String,
    value: String,
    color: Color,
    icon: ImageVector,
    modifier: Modifier = Modifier
) {
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = modifier
    ) {
        Column(Modifier.padding(14.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(title, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .background(color.copy(alpha = 0.14f), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(15.dp))
                }
            }
            Spacer(Modifier.height(6.dp))
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = color)
        }
    }
}
