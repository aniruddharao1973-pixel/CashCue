package com.cashcue.app.ui

import java.text.NumberFormat
import java.util.Locale

fun formatInr(amount: Double): String {
    val format = NumberFormat.getCurrencyInstance(Locale("en", "IN"))
    return format.format(amount)
}

fun shortDate(iso: String?): String {
    if (iso.isNullOrBlank()) return "-"
    return iso.replace("T", " ").take(16)
}
