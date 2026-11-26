package com.cashcue.app.data.local

import android.content.Context

class SessionManager(context: Context) {
    private val prefs = context.getSharedPreferences("cashcue_prefs", Context.MODE_PRIVATE)

    var token: String?
        get() = prefs.getString("jwt_token", null)
        set(value) = prefs.edit().putString("jwt_token", value).apply()

    var baseUrl: String
        get() = prefs.getString("api_base_url", "http://10.0.2.2:5000/api/") ?: "http://10.0.2.2:5000/api/"
        set(value) {
            val trimmed = value.trim()
            val normalized = if (trimmed.endsWith("/")) trimmed else "$trimmed/"
            prefs.edit().putString("api_base_url", normalized).apply()
        }

    var isDarkTheme: Boolean
        get() = prefs.getBoolean("dark_theme", false)
        set(value) = prefs.edit().putBoolean("dark_theme", value).apply()

    var pinEnabled: Boolean
        get() = prefs.getBoolean("pin_enabled", false)
        set(value) = prefs.edit().putBoolean("pin_enabled", value).apply()

    var biometricEnabled: Boolean
        get() = prefs.getBoolean("biometric_enabled", false)
        set(value) = prefs.edit().putBoolean("biometric_enabled", value).apply()

    fun clearSession() {
        prefs.edit().remove("jwt_token").remove("pin_enabled").remove("biometric_enabled").apply()
    }
}
