package com.cashcue.app

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.fragment.app.FragmentActivity
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.ui.CashCueApp

class MainActivity : FragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val sessionManager = SessionManager(applicationContext)
        setContent {
            CashCueApp(activity = this, sessionManager = sessionManager)
        }
    }
}
