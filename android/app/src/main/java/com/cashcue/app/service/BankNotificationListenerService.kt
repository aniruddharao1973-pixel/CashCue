package com.cashcue.app.service

import android.app.Notification
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.text.TextUtils
import android.util.Log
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
import kotlinx.coroutines.withContext
import retrofit2.HttpException
import java.time.Instant

class BankNotificationListenerService : NotificationListenerService() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onListenerConnected() {
        super.onListenerConnected()
        SessionManager(applicationContext).listenerConnected = true
        Log.i(TAG, "CashCue notification listener connected")
        serviceScope.launch {
            flushPending(applicationContext)
            // Catch up any active payment notifications still in the shade
            try {
                activeNotifications?.forEach { sbn ->
                    processNotification(sbn)
                }
            } catch (e: Exception) {
                Log.w(TAG, "Active notification catch-up skipped: ${e.message}")
            }
        }
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        SessionManager(applicationContext).listenerConnected = false
        Log.w(TAG, "CashCue notification listener disconnected")
        if (isNotificationServiceEnabled(applicationContext)) {
            requestServiceRebind(applicationContext)
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        processNotification(sbn)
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
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty().trim()
        val normalText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty().trim()
        val subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString().orEmpty().trim()
        val textLines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
            ?.joinToString(" ")?.trim().orEmpty()

        val primaryBody = bigText.ifBlank { normalText }.ifBlank { textLines }
        val body = if (subText.isNotBlank() && !primaryBody.contains(subText, ignoreCase = true) && !rawTitle.contains(subText, ignoreCase = true)) {
            listOf(primaryBody, subText).filter { it.isNotBlank() }.joinToString(" ")
        } else {
            primaryBody
        }
        if (rawTitle.isBlank() && body.isBlank()) return

        val appLabel = resolveAppLabel(pkg)
        val enrichedTitle = when {
            appLabel.isBlank() -> rawTitle
            rawTitle.isBlank() -> appLabel
            rawTitle.contains(appLabel, ignoreCase = true) -> rawTitle
            else -> "$appLabel - $rawTitle"
        }

        val session = SessionManager(applicationContext)
        session.listenerConnected = true

        // Pre-filter on device so non-transaction alerts (OTP, promos, failed, etc.) are ignored immediately
        val parsed = BankNotificationParser.parse(enrichedTitle, body, pkg)
        if (!parsed.isValidTransaction) {
            Log.d(TAG, "Ignored notification ($pkg): ${parsed.reason}")
            if (isKnownFinancialPackage(pkg, enrichedTitle)) {
                session.lastNotificationLog = "Ignored (${appLabel.ifBlank { pkg }}): ${parsed.reason}"
            }
            return
        }

        if (!session.isLoggedIn()) {
            session.lastNotificationLog = "Detected ${parsed.type} ₹${parsed.amount}, but user is not logged in"
            Log.d(TAG, "User not logged in; skipping notification upload")
            return
        }

        val req = NotificationIngestRequest(
            title = enrichedTitle,
            body = body,
            packageName = pkg,
            receivedAt = Instant.ofEpochMilli(sbn.postTime).toString()
        )
        val label = "${appLabel.ifBlank { pkg }} (${parsed.type} ₹${parsed.amount})"

        serviceScope.launch {
            val sent = syncWithRetry(session, req, label)
            if (sent) {
                flushPending(applicationContext)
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
        super.onDestroy()
        serviceScope.cancel()
    }

    companion object {
        private const val TAG = "CashCueNotifListener"
        private val retryDelaysMs = longArrayOf(0L, 2000L, 5000L)

        suspend fun syncWithRetry(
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
                    lastError = "HTTP ${e.code()}"
                    Log.w(TAG, "Attempt failed for $label: $lastError")
                } catch (e: Exception) {
                    lastError = e.message ?: "network error"
                    Log.w(TAG, "Attempt failed for $label: $lastError")
                }
            }
            session.enqueuePendingNotification(req)
            session.lastNotificationLog = "Queued for retry ($label): $lastError"
            return false
        }

        suspend fun flushPending(context: Context) {
            withContext(Dispatchers.IO) {
                val session = SessionManager(context.applicationContext)
                if (!session.isLoggedIn()) return@withContext
                val pending = session.getPendingNotifications()
                if (pending.isEmpty()) return@withContext

                val remaining = mutableListOf<NotificationIngestRequest>()
                val api = ApiClient.getService(session)
                for (item in pending) {
                    try {
                        val res = api.ingestNotification(item)
                        session.lastNotificationLog = "Flushed queued: ${item.title} -> ${res.status}"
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
                    } catch (_: Exception) {
                        remaining.add(item)
                    }
                }
                session.replacePendingNotifications(remaining)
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

        fun openNotificationAccessSettings(context: Context) {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }

        fun ensureListenerBound(context: Context): Boolean {
            val enabled = isNotificationServiceEnabled(context)
            if (enabled) {
                requestServiceRebind(context)
            } else {
                SessionManager(context.applicationContext).listenerConnected = false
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
                    // Fallback to full battery optimization settings list
                }
                try {
                    val fallbackIntent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(fallbackIntent)
                    return
                } catch (_: Exception) {}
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
