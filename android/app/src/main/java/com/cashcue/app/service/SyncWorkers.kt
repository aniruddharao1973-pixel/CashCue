package com.cashcue.app.service

import android.content.Context
import android.util.Log
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.cashcue.app.data.local.SessionManager
import java.util.concurrent.TimeUnit

/**
 * Runs whenever network connectivity is available to reliably flush queued
 * payment notifications that failed during Doze mode, Wi-Fi/cellular switches,
 * or temporary server/network outages.
 */
class PendingSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val ctx = applicationContext
        val session = SessionManager(ctx)
        if (!session.isLoggedIn()) return Result.success()

        Log.i(TAG, "PendingSyncWorker running (attempt=$runAttemptCount)")
        BankNotificationListenerService.ensureListenerBound(ctx, allowComponentToggle = false)
        BankNotificationListenerService.refreshTokenIfNeeded(ctx)
        BankNotificationListenerService.flushPending(ctx)

        val remaining = session.getPendingNotifications()
        return if (remaining.isNotEmpty() && runAttemptCount < MAX_RETRIES) {
            Log.w(TAG, "PendingSyncWorker still has ${remaining.size} queued item(s); scheduling retry")
            Result.retry()
        } else {
            Result.success()
        }
    }

    companion object {
        private const val TAG = "CashCuePendingSync"
        private const val MAX_RETRIES = 8
    }
}

/**
 * 24/7 periodic watchdog (every 15 minutes) that survives app swipe-away, Doze mode,
 * and device reboots. Rebinds a killed NotificationListenerService, catches up active
 * shade notifications, silently refreshes JWT tokens, and flushes queued payments.
 */
class SyncWatchdogWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val ctx = applicationContext
        val session = SessionManager(ctx)
        session.lastWatchdogRunMs = System.currentTimeMillis()

        val enabled = BankNotificationListenerService.isNotificationServiceEnabled(ctx)
        if (enabled) {
            val alive = BankNotificationListenerService.isServiceAlive()
            if (!alive) {
                Log.w(TAG, "Watchdog detected unbound notification listener — requesting rebind")
                BankNotificationListenerService.ensureListenerBound(ctx, allowComponentToggle = true)
            } else {
                BankNotificationListenerService.catchUpActiveNotifications()
            }
        } else {
            session.listenerConnected = false
        }

        if (session.isLoggedIn()) {
            BankNotificationListenerService.refreshTokenIfNeeded(ctx)
            if (session.getPendingNotifications().isNotEmpty()) {
                BankNotificationListenerService.flushPending(ctx)
                if (session.getPendingNotifications().isNotEmpty()) {
                    SyncScheduler.enqueuePendingSync(ctx)
                }
            }
        }

        return Result.success()
    }

    companion object {
        private const val TAG = "CashCueWatchdog"
    }
}

object SyncScheduler {
    private const val WATCHDOG_WORK_NAME = "cashcue_24x7_watchdog"
    private const val PENDING_SYNC_WORK_NAME = "cashcue_pending_sync"
    private const val TAG = "CashCueSyncScheduler"

    fun ensureWatchdogScheduled(context: Context) {
        try {
            val request = PeriodicWorkRequestBuilder<SyncWatchdogWorker>(
                15, TimeUnit.MINUTES
            )
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.MINUTES)
                .build()

            WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
                WATCHDOG_WORK_NAME,
                ExistingPeriodicWorkPolicy.UPDATE,
                request
            )
        } catch (e: Exception) {
            Log.w(TAG, "Could not schedule 24/7 watchdog: ${e.message}")
        }
    }

    fun enqueuePendingSync(context: Context) {
        try {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = OneTimeWorkRequestBuilder<PendingSyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                PENDING_SYNC_WORK_NAME,
                ExistingWorkPolicy.REPLACE,
                request
            )
        } catch (e: Exception) {
            Log.w(TAG, "Could not enqueue pending sync worker: ${e.message}")
        }
    }
}
