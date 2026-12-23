package com.cashcue.app

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.compose.setContent
import androidx.fragment.app.FragmentActivity
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.service.BankNotificationListenerService
import com.cashcue.app.service.SyncScheduler
import com.cashcue.app.ui.CashCueApp

class MainActivity : FragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setFlags(
            WindowManager.LayoutParams.FLAG_SECURE,
            WindowManager.LayoutParams.FLAG_SECURE
        )
        SyncScheduler.ensureWatchdogScheduled(applicationContext)
        BankNotificationListenerService.ensureListenerBound(applicationContext, allowComponentToggle = true)
        val sessionManager = SessionManager(applicationContext)
        setContent {
            CashCueApp(activity = this, sessionManager = sessionManager)
        }
    }
}
