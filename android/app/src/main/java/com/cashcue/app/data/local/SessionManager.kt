package com.cashcue.app.data.local

import android.content.Context

class SessionManager(context: Context) {
    private val prefs = context.getSharedPreferences("cashcue_prefs", Context.MODE_PRIVATE)

    var token: String?
        get() = prefs.getString("jwt_token", null)
        set(value) {
            if (value == null) prefs.edit().remove("jwt_token").apply()
            else prefs.edit().putString("jwt_token", value).apply()
        }

    var baseUrl: String
        get() = prefs.getString("base_url", DEFAULT_BASE_URL) ?: DEFAULT_BASE_URL
        set(value) {
            val trimmed = value.trim().let { if (it.endsWith("/")) it else "$it/" }
            prefs.edit().putString("base_url", trimmed).apply()
        }

    var darkTheme: Boolean
        get() = prefs.getBoolean("dark_theme", false)
        set(value) = prefs.edit().putBoolean("dark_theme", value).apply()

    var pinEnabled: Boolean
        get() = prefs.getBoolean("pin_enabled", false)
        set(value) = prefs.edit().putBoolean("pin_enabled", value).apply()

    var biometricEnabled: Boolean
        get() = prefs.getBoolean("biometric_enabled", false)
        set(value) = prefs.edit().putBoolean("biometric_enabled", value).apply()

    var listenerConnected: Boolean
        get() = prefs.getBoolean("listener_connected", false)
        set(value) = prefs.edit().putBoolean("listener_connected", value).apply()

    var lastNotificationLog: String
        get() = prefs.getString("last_notification_log", "No notifications captured yet")
            ?: "No notifications captured yet"
        set(value) = prefs.edit().putString("last_notification_log", value).apply()

    fun isLoggedIn(): Boolean = !token.isNullOrBlank()

    fun clearAuth() {
        prefs.edit().remove("jwt_token").remove("pin_enabled").remove("biometric_enabled").apply()
    }

    companion object {
        const val DEFAULT_BASE_URL = "https://cashcue.micrologicglobal.com/api/"
    }
}
