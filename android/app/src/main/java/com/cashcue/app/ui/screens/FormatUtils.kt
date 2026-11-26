package com.cashcue.app.ui.screens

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

fun shortDate(iso: String): String {
    if (iso.length >= 16) {
        return iso.substring(0, 10) + " " + iso.substring(11, 16)
    }
    return iso.ifBlank { "-" }
}
