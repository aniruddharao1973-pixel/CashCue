package com.cashcue.app.service

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import com.cashcue.app.data.local.SessionManager

/**
 * Restores 24/7 notification tracking automatically after phone reboot or app update.
 */
class TrackingBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (
            action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED &&
            action != "android.intent.action.QUICKBOOT_POWERON" &&
            action != "com.htc.intent.action.QUICKBOOT_POWERON"
        ) {
            return
        }

        val appCtx = context.applicationContext
        Log.i(TAG, "Received $action — restoring 24/7 CashCue tracking")
        SyncScheduler.ensureWatchdogScheduled(appCtx)
        BankNotificationListenerService.ensureListenerBound(appCtx, allowComponentToggle = true)

        val session = SessionManager(appCtx)
        if (session.isLoggedIn() && session.getPendingNotifications().isNotEmpty()) {
            SyncScheduler.enqueuePendingSync(appCtx)
        }
    }

    companion object {
        private const val TAG = "CashCueBootReceiver"
    }
}
