package com.cashcue.app.ui

import java.text.NumberFormat
import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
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

fun compactInr(amount: Double): String {
    val abs = kotlin.math.abs(amount)
    val sign = if (amount < 0) "-" else ""
    return when {
        abs >= 10000000 -> "${sign}₹${String.format(Locale.US, "%.1fCr", abs / 10000000)}"
        abs >= 100000 -> "${sign}₹${String.format(Locale.US, "%.1fL", abs / 100000)}"
        abs >= 1000 -> "${sign}₹${String.format(Locale.US, "%.1fK", abs / 1000)}"
        else -> "${sign}₹${String.format(Locale.US, "%.0f", abs)}"
    }
}

fun shortDate(iso: String?): String {
    if (iso.isNullOrBlank()) return "-"
    return try {
        val dt = parseInstant(iso)?.atZone(ZoneId.systemDefault())
        if (dt != null) dt.format(DateTimeFormatter.ofPattern("dd MMM, hh:mm a", Locale("en", "IN")))
        else iso.replace("T", " ").take(16)
    } catch (_: Exception) {
        iso.replace("T", " ").take(16)
    }
}

fun shortTime(iso: String?): String {
    if (iso.isNullOrBlank()) return "-"
    return try {
        val dt = parseInstant(iso)?.atZone(ZoneId.systemDefault())
        dt?.format(DateTimeFormatter.ofPattern("hh:mm a", Locale("en", "IN")))
            ?: iso.substringAfter("T", iso).take(5)
    } catch (_: Exception) {
        iso.replace("T", " ").take(16)
    }
}

fun dateGroupLabel(iso: String?): String {
    if (iso.isNullOrBlank()) return "Earlier"
    return try {
        val date = parseInstant(iso)?.atZone(ZoneId.systemDefault())?.toLocalDate()
            ?: LocalDate.parse(iso.take(10))
        val today = LocalDate.now()
        val diff = ChronoUnit.DAYS.between(date, today)
        when (diff) {
            0L -> "Today"
            1L -> "Yesterday"
            else -> date.format(DateTimeFormatter.ofPattern("dd MMM yyyy", Locale("en", "IN")))
        }
    } catch (_: Exception) {
        iso.take(10)
    }
}

private fun parseInstant(iso: String): Instant? {
    return try {
        Instant.parse(iso)
    } catch (_: Exception) {
        try {
            OffsetDateTime.parse(iso).toInstant()
        } catch (_: Exception) {
            null
        }
    }
}
