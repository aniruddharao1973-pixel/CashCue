package com.cashcue.app

import com.cashcue.app.service.BankNotificationParser
import org.junit.Assert.*
import org.junit.Test

class BankNotificationParserTest {
    @Test
    fun parsesHdfcDebitNotification() {
        val result = BankNotificationParser.parse(
            "HDFC Bank",
            "Amt Sent Rs.450.00 From HDFC Bank A/C *1234 To SWIGGY Ref 432198765432"
        )
        assertTrue(result.isValidTransaction)
        assertEquals("debit", result.type)
        assertEquals(450.0, result.amount ?: 0.0, 0.01)
        assertEquals("HDFC Bank", result.bankName)
        assertEquals("XXXX1234", result.accountNumberMasked)
        assertEquals("432198765432", result.upiReference)
    }

    @Test
    fun parsesSbiCreditNotification() {
        val result = BankNotificationParser.parse(
            "SBI Alert",
            "Your A/c X5678 is credited by INR 25,000.50 from ACME Ref No UTR9988776655"
        )
        assertTrue(result.isValidTransaction)
        assertEquals("credit", result.type)
        assertEquals(25000.50, result.amount ?: 0.0, 0.01)
        assertEquals("State Bank of India", result.bankName)
    }

    @Test
    fun ignoresOtpNotification() {
        val result = BankNotificationParser.parse(
            "HDFC Bank",
            "123456 is your OTP for Rs.1500 transaction on Card XX1234."
        )
        assertFalse(result.isValidTransaction)
    }

    @Test
    fun ignoresPromotionalAndFailedNotifications() {
        val promo = BankNotificationParser.parse(
            "ICICI Bank",
            "Exclusive Deal! Spend Rs.2000 and get flat 10% off cashback up to Rs.200."
        )
        assertFalse(promo.isValidTransaction)

        val failed = BankNotificationParser.parse(
            "Axis Bank",
            "Your UPI payment of Rs.500.00 has failed due to insufficient balance."
        )
        assertFalse(failed.isValidTransaction)
    }

    @Test
    fun ignoresUpiCollectRequest() {
        val req = BankNotificationParser.parse(
            "PhonePe",
            "Rahul has requested Rs.900.00 on UPI. Approve request to pay."
        )
        assertFalse(req.isValidTransaction)
    }
}
