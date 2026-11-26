package com.cashcue.app.data.local

import android.content.Context
import com.cashcue.app.data.model.NotificationIngestRequest
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken

class SessionManager(context: Context) {
    private val prefs = context.getSharedPreferences("cashcue_prefs", Context.MODE_PRIVATE)
    private val gson = Gson()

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

    var profilePhoto: String
        get() = prefs.getString("profile_photo", "") ?: ""
        set(value) = prefs.edit().putString("profile_photo", value).apply()

    @Synchronized
    fun getPendingNotifications(): List<NotificationIngestRequest> {
        val raw = prefs.getString("pending_notifications", null) ?: return emptyList()
        return try {
            val type = object : TypeToken<List<NotificationIngestRequest>>() {}.type
            gson.fromJson<List<NotificationIngestRequest>>(raw, type) ?: emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    @Synchronized
    fun enqueuePendingNotification(req: NotificationIngestRequest) {
        val current = getPendingNotifications().toMutableList()
        val exists = current.any {
            it.title == req.title && it.body == req.body && it.receivedAt == req.receivedAt
        }
        if (!exists) {
            current.add(req)
            val trimmed = if (current.size > 50) current.takeLast(50) else current
            replacePendingNotifications(trimmed)
        }
    }

    @Synchronized
    fun replacePendingNotifications(list: List<NotificationIngestRequest>) {
        if (list.isEmpty()) {
            prefs.edit().remove("pending_notifications").apply()
        } else {
            prefs.edit().putString("pending_notifications", gson.toJson(list)).apply()
        }
    }

    fun isLoggedIn(): Boolean = !token.isNullOrBlank()

    fun clearAuth() {
        prefs.edit()
            .remove("jwt_token")
            .remove("pin_enabled")
            .remove("biometric_enabled")
            .remove("profile_photo")
            .apply()
    }

    companion object {
        const val DEFAULT_BASE_URL = "https://cashcue.micrologicglobal.com/api/"
    }
}
