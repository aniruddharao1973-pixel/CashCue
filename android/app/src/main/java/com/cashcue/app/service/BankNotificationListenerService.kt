package com.cashcue.app.service

import android.app.Notification
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.text.TextUtils
import android.util.Log
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.NotificationIngestRequest
import com.cashcue.app.data.remote.ApiClient
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant

class BankNotificationListenerService : NotificationListenerService() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName ?: ""
        if (pkg == packageName) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty()
        val normalText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
        val body = if (bigText.length >= normalText.length) bigText else normalText

        if (title.isBlank() && body.isBlank()) return

        // Pre-filter on device so non-transaction alerts (OTP, promos, failed, etc.) are ignored immediately
        val parsed = BankNotificationParser.parse(title, body, pkg)
        if (!parsed.isValidTransaction) {
            Log.d(TAG, "Ignored notification ($pkg): ${parsed.reason}")
            return
        }

        val session = SessionManager(applicationContext)
        if (!session.isLoggedIn()) {
            Log.d(TAG, "User not logged in; skipping notification upload")
            return
        }

        val receivedAt = Instant.ofEpochMilli(sbn.postTime).toString()
        serviceScope.launch {
            try {
                val res = ApiClient.getService(session).ingestNotification(
                    NotificationIngestRequest(
                        title = title,
                        body = body,
                        packageName = pkg,
                        receivedAt = receivedAt
                    )
                )
                Log.i(TAG, "Ingested notification status=${res.status}")
            } catch (e: Exception) {
                Log.e(TAG, "Failed to sync bank notification: ${e.message}")
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        serviceScope.cancel()
    }

    companion object {
        private const val TAG = "CashCueNotifListener"

        fun isNotificationServiceEnabled(context: Context): Boolean {
            val flat = Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners"
            ) ?: return false
            if (TextUtils.isEmpty(flat)) return false
            val target = ComponentName(context, BankNotificationListenerService::class.java).flattenToString()
            return flat.split(":").any { it.equals(target, ignoreCase = true) }
        }

        fun openNotificationAccessSettings(context: Context) {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
    }
}
