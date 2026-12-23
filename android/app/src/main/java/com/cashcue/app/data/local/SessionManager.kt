package com.cashcue.app.data.local

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.cashcue.app.data.model.NotificationIngestRequest
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class SessionManager(context: Context) {
    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences("cashcue_prefs", Context.MODE_PRIVATE)
    private val gson = Gson()

    private fun getOrCreateAesKey(): SecretKey {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = ks.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing
        val keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        keyGenerator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return keyGenerator.generateKey()
    }

    private fun encryptValue(plain: String): String {
        return try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateAesKey())
            val iv = cipher.iv
            val encrypted = cipher.doFinal(plain.toByteArray(StandardCharsets.UTF_8))
            val ivB64 = Base64.encodeToString(iv, Base64.NO_WRAP)
            val dataB64 = Base64.encodeToString(encrypted, Base64.NO_WRAP)
            "$ENC_PREFIX$ivB64:$dataB64"
        } catch (_: Exception) {
            plain
        }
    }

    private fun decryptValue(stored: String): String {
        if (!stored.startsWith(ENC_PREFIX)) return stored
        return try {
            val payload = stored.removePrefix(ENC_PREFIX)
            val parts = payload.split(":", limit = 2)
            if (parts.size != 2) return ""
            val iv = Base64.decode(parts[0], Base64.NO_WRAP)
            val data = Base64.decode(parts[1], Base64.NO_WRAP)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateAesKey(), GCMParameterSpec(128, iv))
            String(cipher.doFinal(data), StandardCharsets.UTF_8)
        } catch (_: Exception) {
            ""
        }
    }

    var token: String?
        get() {
            val raw = prefs.getString("jwt_token", null) ?: return null
            if (!raw.startsWith(ENC_PREFIX) && raw.isNotBlank()) {
                // Transparently upgrade legacy plaintext token into Android Keystore encryption
                prefs.edit().putString("jwt_token", encryptValue(raw)).apply()
                return raw
            }
            return decryptValue(raw).takeIf { it.isNotBlank() }
        }
        set(value) {
            if (value.isNullOrBlank()) prefs.edit().remove("jwt_token").apply()
            else prefs.edit().putString("jwt_token", encryptValue(value)).apply()
        }

    var baseUrl: String
        get() {
            val stored = prefs.getString("base_url", DEFAULT_BASE_URL) ?: DEFAULT_BASE_URL
            val normalized = normalizeBaseUrl(stored)
            if (normalized != stored) {
                prefs.edit().putString("base_url", normalized).apply()
            }
            return normalized
        }
        set(value) {
            prefs.edit().putString("base_url", normalizeBaseUrl(value)).apply()
        }

    private fun normalizeBaseUrl(value: String): String {
        var trimmed = value.trim()
        if (trimmed.isBlank()) return DEFAULT_BASE_URL
        val isLocalCleartext = trimmed.startsWith("http://localhost") || trimmed.startsWith("http://10.0.2.2")
        if (trimmed.startsWith("http://") && !isLocalCleartext) {
            trimmed = "https://${trimmed.removePrefix("http://")}"
        } else if (!trimmed.startsWith("https://") && !isLocalCleartext) {
            trimmed = "https://$trimmed"
        }
        return if (trimmed.endsWith("/")) trimmed else "$trimmed/"
    }

    var darkTheme: Boolean
        get() = prefs.getBoolean("dark_theme", false)
        set(value) = prefs.edit().putBoolean("dark_theme", value).apply()

    var pinEnabled: Boolean
        get() = prefs.getBoolean("pin_enabled", false)
        set(value) = prefs.edit().putBoolean("pin_enabled", value).apply()

    var autoLockSeconds: Int
        get() = prefs.getInt("auto_lock_seconds", 60)
        set(value) = prefs.edit().putInt("auto_lock_seconds", value).apply()

    var userName: String
        get() = prefs.getString("user_name", "") ?: ""
        set(value) = prefs.edit().putString("user_name", value).apply()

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

    var setupPromptDismissed: Boolean
        get() = prefs.getBoolean("setup_prompt_dismissed", false)
        set(value) = prefs.edit().putBoolean("setup_prompt_dismissed", value).apply()

    var lastTokenRefreshMs: Long
        get() = prefs.getLong("last_token_refresh_ms", 0L)
        set(value) = prefs.edit().putLong("last_token_refresh_ms", value).apply()

    var lastWatchdogRunMs: Long
        get() = prefs.getLong("last_watchdog_run_ms", 0L)
        set(value) = prefs.edit().putLong("last_watchdog_run_ms", value).apply()

    var lastSyncSuccessMs: Long
        get() = prefs.getLong("last_sync_success_ms", 0L)
        set(value) = prefs.edit().putLong("last_sync_success_ms", value).apply()

    @Synchronized
    fun getPendingNotifications(): List<NotificationIngestRequest> {
        val raw = prefs.getString("pending_notifications", null) ?: return emptyList()
        val json = decryptValue(raw)
        if (json.isBlank()) return emptyList()
        return try {
            val type = object : TypeToken<List<NotificationIngestRequest>>() {}.type
            gson.fromJson<List<NotificationIngestRequest>>(json, type) ?: emptyList()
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
            val trimmed = if (current.size > MAX_PENDING_QUEUE) current.takeLast(MAX_PENDING_QUEUE) else current
            replacePendingNotifications(trimmed)
        }
    }

    @Synchronized
    fun removePendingNotification(target: NotificationIngestRequest) {
        val current = getPendingNotifications()
        if (current.isEmpty()) return
        val remaining = current.filterNot {
            it.title == target.title &&
                it.body == target.body &&
                it.packageName == target.packageName &&
                it.receivedAt == target.receivedAt
        }
        replacePendingNotifications(remaining)
    }

    @Synchronized
    fun replacePendingNotifications(list: List<NotificationIngestRequest>) {
        if (list.isEmpty()) {
            prefs.edit().remove("pending_notifications").apply()
        } else {
            prefs.edit().putString("pending_notifications", encryptValue(gson.toJson(list))).apply()
        }
    }

    fun isLoggedIn(): Boolean = !token.isNullOrBlank()

    fun clearAuth() {
        prefs.edit()
            .remove("jwt_token")
            .remove("pin_enabled")
            .remove("auto_lock_seconds")
            .remove("user_name")
            .remove("biometric_enabled")
            .remove("profile_photo")
            .remove("setup_prompt_dismissed")
            .remove("last_token_refresh_ms")
            .apply()
    }

    companion object {
        // Update to your deployed Vercel URL (e.g. "https://<your-app>.vercel.app/api/")
        const val DEFAULT_BASE_URL = "http://10.0.2.2:5000/api/"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val KEY_ALIAS = "cashcue_aes_gcm_key_v1"
        private const val ENC_PREFIX = "enc_v1:"
        private const val MAX_PENDING_QUEUE = 250
    }
}
