package com.cashcue.app.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.text.TextUtils
import android.util.Log
import androidx.core.app.NotificationCompat
import com.cashcue.app.MainActivity
import com.cashcue.app.R
import com.cashcue.app.data.LiveSyncBus
import com.cashcue.app.data.LiveSyncEvent
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.NotificationIngestRequest
import com.cashcue.app.data.remote.ApiClient
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import retrofit2.HttpException
import java.time.Instant

class BankNotificationListenerService : NotificationListenerService() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    override fun onCreate() {
        super.onCreate()
        SyncScheduler.ensureWatchdogScheduled(applicationContext)
        if (isNotificationServiceEnabled(applicationContext)) {
            startKeepAliveForeground()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (isNotificationServiceEnabled(applicationContext)) {
            startKeepAliveForeground()
        }
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        super.onTaskRemoved(rootIntent)
        Log.i(TAG, "App removed from recents — preserving 24/7 notification listener")
        SyncScheduler.ensureWatchdogScheduled(applicationContext)
        if (isNotificationServiceEnabled(applicationContext)) {
            requestServiceRebind(applicationContext)
        }
        val session = SessionManager(applicationContext)
        if (session.isLoggedIn() && session.getPendingNotifications().isNotEmpty()) {
            SyncScheduler.enqueuePendingSync(applicationContext)
        }
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        activeInstance = this
        SessionManager(applicationContext).listenerConnected = true
        Log.i(TAG, "CashCue notification listener connected (24/7 mode)")

        startKeepAliveForeground()
        registerNetworkCallback()
        SyncScheduler.ensureWatchdogScheduled(applicationContext)

        serviceScope.launch {
            refreshTokenIfNeeded(applicationContext)
            flushPending(applicationContext)
            scanActiveNotificationsInternal()
        }
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        if (activeInstance === this) {
            activeInstance = null
        }
        SessionManager(applicationContext).listenerConnected = false
        Log.w(TAG, "CashCue notification listener disconnected")
        if (isNotificationServiceEnabled(applicationContext)) {
            requestServiceRebind(applicationContext)
            SyncScheduler.ensureWatchdogScheduled(applicationContext)
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        processNotification(sbn)
    }

    private fun scanActiveNotificationsInternal() {
        try {
            activeNotifications?.forEach { sbn ->
                processNotification(sbn)
            }
        } catch (e: Exception) {
            Log.w(TAG, "Active notification catch-up skipped: ${e.message}")
        }
    }

    private fun startKeepAliveForeground() {
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    KEEP_ALIVE_CHANNEL_ID,
                    "24/7 Live Payment Tracking",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Keeps CashCue's bank & UPI notification tracker active around the clock"
                    setShowBadge(false)
                    setSound(null, null)
                    enableVibration(false)
                }
                nm.createNotificationChannel(channel)
            }

            val openAppIntent = Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val pendingIntentFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            } else {
                PendingIntent.FLAG_UPDATE_CURRENT
            }
            val contentIntent = PendingIntent.getActivity(this, 0, openAppIntent, pendingIntentFlags)

            val notification = NotificationCompat.Builder(this, KEEP_ALIVE_CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_cashcue)
                .setContentTitle("CashCue Live Tracking Active")
                .setContentText("Monitoring bank & UPI payment alerts 24/7")
                .setOngoing(true)
                .setSilent(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .setContentIntent(contentIntent)
                .build()

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    KEEP_ALIVE_NOTIF_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )
            } else {
                startForeground(KEEP_ALIVE_NOTIF_ID, notification)
            }
        } catch (e: Exception) {
            Log.w(TAG, "Foreground keep-alive start skipped: ${e.message}")
        }
    }

    private fun registerNetworkCallback() {
        if (networkCallback != null) return
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
            val request = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    val session = SessionManager(applicationContext)
                    if (session.isLoggedIn() && session.getPendingNotifications().isNotEmpty()) {
                        serviceScope.launch {
                            flushPending(applicationContext)
                        }
                    }
                }
            }
            cm.registerNetworkCallback(request, callback)
            networkCallback = callback
        } catch (e: Exception) {
            Log.w(TAG, "Network callback registration skipped: ${e.message}")
        }
    }

    private fun unregisterNetworkCallback() {
        val cb = networkCallback ?: return
        networkCallback = null
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            cm?.unregisterNetworkCallback(cb)
        } catch (_: Exception) {
        }
    }

    private fun extractCandidateBodies(sbn: StatusBarNotification, extras: Bundle, rawTitle: String): List<String> {
        val candidates = mutableListOf<String>()

        // 1. MessagingStyle (Google Messages / modern SMS threads):
        // Inspect the newest individual messages first so an earlier OTP in the same bank thread
        // never poisons a later debit/credit SMS!
        try {
            val messagingStyle = NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(sbn.notification)
            val messages = messagingStyle?.messages
            if (!messages.isNullOrEmpty()) {
                for (msg in messages.asReversed()) {
                    val txt = msg.text?.toString().orEmpty().trim()
                    if (txt.isNotBlank()) candidates.add(txt)
                }
            }
        } catch (_: Exception) {
        }

        // 2. InboxStyle / stacked lines: inspect newest individual lines before joined text
        val textLinesArr = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
        if (!textLinesArr.isNullOrEmpty()) {
            for (line in textLinesArr.reversed()) {
                val txt = line?.toString().orEmpty().trim()
                if (txt.isNotBlank()) candidates.add(txt)
            }
        }

        // 3. Standard BigText / Text / SubText fields
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty().trim()
        val normalText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty().trim()
        val subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString().orEmpty().trim()
        val joinedLines = textLinesArr?.joinToString(" ")?.trim().orEmpty()

        val primaryBody = bigText.ifBlank { normalText }.ifBlank { joinedLines }
        val combinedBody = if (
            subText.isNotBlank() &&
            !primaryBody.contains(subText, ignoreCase = true) &&
            !rawTitle.contains(subText, ignoreCase = true)
        ) {
            listOf(primaryBody, subText).filter { it.isNotBlank() }.joinToString(" ")
        } else {
            primaryBody
        }

        if (combinedBody.isNotBlank()) candidates.add(combinedBody)
        if (bigText.isNotBlank()) candidates.add(bigText)
        if (normalText.isNotBlank()) candidates.add(normalText)
        if (joinedLines.isNotBlank()) candidates.add(joinedLines)

        return candidates.distinct()
    }

    private fun processNotification(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if ((sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        val pkg = sbn.packageName ?: ""
        if (pkg == packageName) return

        val extras = sbn.notification?.extras ?: return
        val bigTitle = extras.getCharSequence(Notification.EXTRA_TITLE_BIG)?.toString().orEmpty().trim()
        val rawTitle = bigTitle.ifBlank {
            extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty().trim()
        }

        val candidateBodies = extractCandidateBodies(sbn, extras, rawTitle)
        if (rawTitle.isBlank() && candidateBodies.isEmpty()) return

        val appLabel = resolveAppLabel(pkg)
        val enrichedTitle = when {
            appLabel.isBlank() -> rawTitle
            rawTitle.isBlank() -> appLabel
            rawTitle.contains(appLabel, ignoreCase = true) -> rawTitle
            else -> "$appLabel - $rawTitle"
        }

        val session = SessionManager(applicationContext)
        session.listenerConnected = true

        // Pre-filter on device across individual stacked SMS/MessagingStyle candidates
        val (selectedBody, parsed) = BankNotificationParser.parseBestCandidate(
            title = enrichedTitle,
            candidateBodies = candidateBodies,
            packageName = pkg
        )
        if (!parsed.isValidTransaction) {
            Log.d(TAG, "Ignored notification ($pkg): ${parsed.reason}")
            if (isKnownFinancialPackage(pkg, enrichedTitle)) {
                session.lastNotificationLog = "Ignored (${appLabel.ifBlank { pkg }}): ${parsed.reason}"
            }
            return
        }

        val fingerprint = "$pkg|${sbn.postTime}|${enrichedTitle.hashCode()}|${selectedBody.hashCode()}"
        if (!markProcessedIfNew(fingerprint)) {
            return
        }

        if (!session.isLoggedIn()) {
            session.lastNotificationLog = "Detected ${parsed.type} ₹${parsed.amount}, but user is not logged in"
            Log.d(TAG, "User not logged in; skipping notification upload")
            return
        }

        val req = NotificationIngestRequest(
            title = enrichedTitle,
            body = selectedBody,
            packageName = pkg,
            receivedAt = Instant.ofEpochMilli(sbn.postTime).toString()
        )
        val label = "${appLabel.ifBlank { pkg }} (${parsed.type} ₹${parsed.amount})"

        serviceScope.launch {
            withSyncWakeLock(applicationContext) {
                val sent = syncWithRetry(applicationContext, session, req, label)
                if (sent) {
                    flushPending(applicationContext)
                }
            }
        }
    }

    private fun isKnownFinancialPackage(pkg: String, title: String): Boolean {
        val lower = "$pkg $title".lowercase()
        return lower.contains("paisa") ||
            lower.contains("phonepe") ||
            lower.contains("paytm") ||
            lower.contains("upi") ||
            lower.contains("bank") ||
            lower.contains("kbank") ||
            lower.contains("hdfc") ||
            lower.contains("icici") ||
            lower.contains("sbi") ||
            lower.contains("axis") ||
            lower.contains("cred") ||
            lower.contains("messaging") ||
            lower.contains("mms")
    }

    private fun resolveAppLabel(pkg: String): String {
        if (pkg.isBlank()) return ""
        return try {
            val appInfo = packageManager.getApplicationInfo(pkg, 0)
            packageManager.getApplicationLabel(appInfo).toString().trim()
        } catch (_: Exception) {
            ""
        }
    }

    override fun onDestroy() {
        if (activeInstance === this) {
            activeInstance = null
        }
        unregisterNetworkCallback()
        try {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } catch (_: Exception) {
        }
        serviceScope.cancel()
        super.onDestroy()
    }

    companion object {
        private const val TAG = "CashCueNotifListener"
        private const val KEEP_ALIVE_CHANNEL_ID = "cashcue_live_sync_channel"
        private const val KEEP_ALIVE_NOTIF_ID = 4101
        private const val TOKEN_REFRESH_INTERVAL_MS = 24L * 60L * 60L * 1000L
        private const val MAX_RECENT_FINGERPRINTS = 200
        private val retryDelaysMs = longArrayOf(0L, 2000L, 5000L)
        private val flushMutex = Mutex()
        private val recentFingerprints = LinkedHashSet<String>()

        @Volatile
        private var activeInstance: BankNotificationListenerService? = null

        fun isServiceAlive(): Boolean = activeInstance != null

        fun catchUpActiveNotifications() {
            val instance = activeInstance ?: return
            instance.serviceScope.launch {
                instance.scanActiveNotificationsInternal()
            }
        }

        @Synchronized
        private fun markProcessedIfNew(fingerprint: String): Boolean {
            if (recentFingerprints.contains(fingerprint)) return false
            recentFingerprints.add(fingerprint)
            if (recentFingerprints.size > MAX_RECENT_FINGERPRINTS) {
                val oldest = recentFingerprints.iterator().next()
                recentFingerprints.remove(oldest)
            }
            return true
        }

        private suspend fun withSyncWakeLock(context: Context, block: suspend () -> Unit) {
            var wakeLock: PowerManager.WakeLock? = null
            try {
                val pm = context.applicationContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
                wakeLock = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "CashCue:NotifSync")?.apply {
                    setReferenceCounted(false)
                    acquire(30_000L)
                }
            } catch (_: Exception) {
            }
            try {
                block()
            } finally {
                try {
                    if (wakeLock?.isHeld == true) {
                        wakeLock.release()
                    }
                } catch (_: Exception) {
                }
            }
        }

        suspend fun refreshTokenIfNeeded(context: Context, force: Boolean = false) {
            withContext(Dispatchers.IO) {
                val session = SessionManager(context.applicationContext)
                if (!session.isLoggedIn()) return@withContext
                val now = System.currentTimeMillis()
                if (!force && (now - session.lastTokenRefreshMs) < TOKEN_REFRESH_INTERVAL_MS) {
                    return@withContext
                }
                try {
                    val res = ApiClient.getService(session).refreshToken()
                    if (res.token.isNotBlank()) {
                        session.token = res.token
                        session.lastTokenRefreshMs = now
                        Log.i(TAG, "JWT refreshed silently for 24/7 sync")
                    }
                } catch (e: HttpException) {
                    if (e.code() == 401) {
                        Log.w(TAG, "Silent JWT refresh got 401 — sign-in required")
                    }
                } catch (e: Exception) {
                    Log.d(TAG, "Silent JWT refresh deferred: ${e.message}")
                }
            }
        }

        suspend fun syncWithRetry(
            context: Context,
            session: SessionManager,
            req: NotificationIngestRequest,
            label: String
        ): Boolean {
            var lastError: String? = null
            for (waitMs in retryDelaysMs) {
                if (waitMs > 0) delay(waitMs)
                try {
                    val res = ApiClient.getService(session).ingestNotification(req)
                    session.lastNotificationLog = "$label -> ${res.status}"
                    session.lastSyncSuccessMs = System.currentTimeMillis()
                    Log.i(TAG, "Ingested $label status=${res.status}")
                    res.transaction?.let { tx ->
                        LiveSyncBus.emit(
                            LiveSyncEvent(
                                transactionId = tx.id,
                                type = tx.type,
                                amount = tx.amount,
                                counterparty = tx.counterparty,
                                bankName = tx.bankName,
                                showBanner = res.processed
                            )
                        )
                    }
                    return true
                } catch (e: HttpException) {
                    if (e.code() == 401) {
                        session.enqueuePendingNotification(req)
                        session.lastNotificationLog = "Session expired (401) — open CashCue and sign in again to sync $label"
                        Log.w(TAG, "Auth expired (401) for $label")
                        return false
                    }
                    if (e.code() == 400) {
                        session.lastNotificationLog = "Skipped invalid alert ($label): HTTP 400"
                        return false
                    }
                    lastError = "HTTP ${e.code()}"
                    Log.w(TAG, "Attempt failed for $label: $lastError")
                } catch (e: Exception) {
                    lastError = e.message ?: "network error"
                    Log.w(TAG, "Attempt failed for $label: $lastError")
                }
            }
            session.enqueuePendingNotification(req)
            session.lastNotificationLog = "Queued for background retry ($label): $lastError"
            SyncScheduler.enqueuePendingSync(context.applicationContext)
            return false
        }

        suspend fun flushPending(context: Context) {
            flushMutex.withLock {
                withContext(Dispatchers.IO) {
                    val appCtx = context.applicationContext
                    val session = SessionManager(appCtx)
                    if (!session.isLoggedIn()) return@withContext
                    val snapshot = session.getPendingNotifications()
                    if (snapshot.isEmpty()) return@withContext

                    val api = ApiClient.getService(session)
                    var anyFailed = false

                    for (item in snapshot) {
                        try {
                            val res = api.ingestNotification(item)
                            session.removePendingNotification(item)
                            session.lastNotificationLog = "Synced queued: ${item.title} -> ${res.status}"
                            session.lastSyncSuccessMs = System.currentTimeMillis()
                            res.transaction?.let { tx ->
                                LiveSyncBus.emit(
                                    LiveSyncEvent(
                                        transactionId = tx.id,
                                        type = tx.type,
                                        amount = tx.amount,
                                        counterparty = tx.counterparty,
                                        bankName = tx.bankName,
                                        showBanner = res.processed
                                    )
                                )
                            }
                        } catch (e: HttpException) {
                            when (e.code()) {
                                401 -> {
                                    session.lastNotificationLog = "Session expired (401) — sign in to flush queued payments"
                                    return@withContext
                                }
                                400 -> {
                                    // Permanently unprocessable payload; remove so queue does not block
                                    session.removePendingNotification(item)
                                }
                                else -> {
                                    anyFailed = true
                                }
                            }
                        } catch (_: Exception) {
                            anyFailed = true
                        }
                    }

                    if (anyFailed && session.getPendingNotifications().isNotEmpty()) {
                        SyncScheduler.enqueuePendingSync(appCtx)
                    }
                }
            }
        }

        fun isNotificationServiceEnabled(context: Context): Boolean {
            val flat = Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners"
            ) ?: return false
            if (TextUtils.isEmpty(flat)) return false
            val target = ComponentName(context, BankNotificationListenerService::class.java).flattenToString()
            return flat.split(":").any { it.equals(target, ignoreCase = true) }
        }

        fun requestServiceRebind(context: Context) {
            try {
                requestRebind(ComponentName(context, BankNotificationListenerService::class.java))
            } catch (e: Exception) {
                Log.w(TAG, "requestRebind failed: ${e.message}")
            }
        }

        private fun toggleListenerComponent(context: Context) {
            try {
                val pm = context.applicationContext.packageManager
                val component = ComponentName(context.applicationContext, BankNotificationListenerService::class.java)
                pm.setComponentEnabledSetting(
                    component,
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP
                )
                pm.setComponentEnabledSetting(
                    component,
                    PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                    PackageManager.DONT_KILL_APP
                )
                Log.i(TAG, "Toggled notification listener component to force Android rebind")
            } catch (e: Exception) {
                Log.w(TAG, "Component toggle rebind skipped: ${e.message}")
            }
        }

        fun openNotificationAccessSettings(context: Context) {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }

        fun ensureListenerBound(context: Context, allowComponentToggle: Boolean = false): Boolean {
            val appCtx = context.applicationContext
            val enabled = isNotificationServiceEnabled(appCtx)
            if (enabled) {
                if (!isServiceAlive()) {
                    requestServiceRebind(appCtx)
                    if (allowComponentToggle) {
                        toggleListenerComponent(appCtx)
                    }
                }
            } else {
                SessionManager(appCtx).listenerConnected = false
            }
            return enabled
        }

        fun isIgnoringBatteryOptimizations(context: Context): Boolean {
            return try {
                val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
                pm?.isIgnoringBatteryOptimizations(context.packageName) ?: true
            } catch (_: Exception) {
                true
            }
        }

        fun openBatteryOptimizationSettings(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                try {
                    val directIntent = Intent(
                        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                        Uri.parse("package:${context.packageName}")
                    ).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(directIntent)
                    return
                } catch (_: Exception) {
                }
                try {
                    val fallbackIntent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(fallbackIntent)
                    return
                } catch (_: Exception) {
                }
            }
            openAppInfoSettings(context)
        }

        fun getOemGuidance(): String {
            val brand = (Build.MANUFACTURER ?: "").lowercase()
            return when {
                brand.contains("xiaomi") || brand.contains("redmi") || brand.contains("poco") ->
                    "Xiaomi/MIUI: Enable Autostart and set Battery Saver to 'No restrictions' for 24/7 tracking."
                brand.contains("samsung") ->
                    "Samsung: Add CashCue to 'Never auto sleeping apps' in Device Care → Battery."
                brand.contains("oneplus") ->
                    "OnePlus: Enable 'Allow background activity' & 'Auto-launch' in App Battery Management."
                brand.contains("vivo") || brand.contains("iqoo") ->
                    "Vivo/iQOO: Enable 'Allow background power consumption' & 'Autostart' in iManager."
                brand.contains("oppo") || brand.contains("realme") ->
                    "Oppo/Realme: Enable 'Allow Auto-launch' & 'Allow background activity' in App Info → Battery."
                else ->
                    "Set Battery usage to Unrestricted so Android never sleeps CashCue in the evening."
            }
        }

        fun openOemBackgroundSettings(context: Context) {
            val oemIntents = listOf(
                // Xiaomi / Redmi / POCO
                Intent().setComponent(ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")),
                // Oppo / Realme
                Intent().setComponent(ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity")),
                Intent().setComponent(ComponentName("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity")),
                Intent().setComponent(ComponentName("com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity")),
                // OnePlus
                Intent().setComponent(ComponentName("com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity")),
                // Vivo / iQOO
                Intent().setComponent(ComponentName("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager")),
                Intent().setComponent(ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity")),
                // Samsung Device Care / Sleeping apps
                Intent().setComponent(ComponentName("com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity")),
                Intent().setComponent(ComponentName("com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity")),
                // Huawei / Honor
                Intent().setComponent(ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"))
            )

            for (intent in oemIntents) {
                try {
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(intent)
                    return
                } catch (_: Exception) {
                }
            }
            openAppInfoSettings(context)
        }

        fun openAppInfoSettings(context: Context) {
            val intent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", context.packageName, null)
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
    }
}
