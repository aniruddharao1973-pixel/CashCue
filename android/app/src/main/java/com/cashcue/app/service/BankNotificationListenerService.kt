package com.cashcue.app.service

import android.app.Notification
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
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
import java.time.Instant

class BankNotificationListenerService : NotificationListenerService() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onListenerConnected() {
        super.onListenerConnected()
        SessionManager(applicationContext).listenerConnected = true
        Log.i(TAG, "CashCue notification listener connected")
        serviceScope.launch {
            flushPending(applicationContext)
        }
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        SessionManager(applicationContext).listenerConnected = false
        Log.w(TAG, "CashCue notification listener disconnected")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if ((sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        val pkg = sbn.packageName ?: ""
        if (pkg == packageName) return

        val extras = sbn.notification?.extras ?: return
        val rawTitle = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty().trim()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty().trim()
        val normalText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty().trim()
        val textLines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
            ?.joinToString(" ")?.trim().orEmpty()

        val body = bigText.ifBlank { normalText }.ifBlank { textLines }
        if (rawTitle.isBlank() && body.isBlank()) return

        val appLabel = resolveAppLabel(pkg)
        val enrichedTitle = when {
            appLabel.isBlank() -> rawTitle
            rawTitle.isBlank() -> appLabel
            rawTitle.contains(appLabel, ignoreCase = true) -> rawTitle
            else -> "$appLabel - $rawTitle"
        }

        // Pre-filter on device so non-transaction alerts (OTP, promos, failed, etc.) are ignored immediately
        val parsed = BankNotificationParser.parse(enrichedTitle, body, pkg)
        if (!parsed.isValidTransaction) {
            Log.d(TAG, "Ignored notification ($pkg): ${parsed.reason}")
            return
        }

        val session = SessionManager(applicationContext)
        session.listenerConnected = true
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
