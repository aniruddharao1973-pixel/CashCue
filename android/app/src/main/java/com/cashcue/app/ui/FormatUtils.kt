package com.cashcue.app.ui

import java.text.NumberFormat
import java.util.Locale

fun formatInr(amount: Double, currency: String = "INR"): String {
    val format = NumberFormat.getCurrencyInstance(Locale("en", "IN"))
    return try {
        format.currency = java.util.Currency.getInstance(currency.ifBlank { "INR" })
        format.format(amount)
    } catch (_: Exception) {
        "₹${String.format(Locale.US, "%.2f", amount)}"
    }
}

fun shortDate(iso: String?): String {
    if (iso.isNullOrBlank()) return "-"
    return iso.replace("T", " ").take(16)
}
