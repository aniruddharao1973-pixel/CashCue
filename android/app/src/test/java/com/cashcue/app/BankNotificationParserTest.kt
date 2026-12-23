package com.cashcue.app

import com.cashcue.app.service.BankNotificationParser
import org.junit.Assert.*
import org.junit.Test

class BankNotificationParserTest {
    @Test
    fun parsesHdfcDebitNotification() {
        val result = BankNotificationParser.parse(
            title = "HDFC Bank",
            body = "Amt Sent Rs.450.00 From HDFC Bank A/C *1234 To SWIGGY on 26-11-26 Ref 432198765432"
        )
        assertTrue(result.isValidTransaction)
        assertEquals("debit", result.data?.type)
        assertEquals(450.0, result.data?.amount ?: 0.0, 0.01)
        assertEquals("HDFC Bank", result.data?.bankName)
        assertEquals("XXXX1234", result.data?.accountNumberMasked)
        assertEquals("432198765432", result.data?.upiReference)
    }

    @Test
    fun parsesSbiCreditNotification() {
        val result = BankNotificationParser.parse(
            title = "SBI Alert",
            body = "Your A/c X5678 is credited by INR 25,000.50 from ACME CORP Ref No UTR9988776655"
        )
        assertTrue(result.isValidTransaction)
        assertEquals("credit", result.data?.type)
        assertEquals(25000.50, result.data?.amount ?: 0.0, 0.01)
        assertEquals("State Bank of India", result.data?.bankName)
        assertEquals("XXXX5678", result.data?.accountNumberMasked)
    }

    @Test
    fun ignoresOtpAndPromotionsAndFailedAlerts() {
        assertFalse(
            BankNotificationParser.parse(
                "HDFC Bank",
                "123456 is your OTP for Rs.1500 transaction"
            ).isValidTransaction
        )
        assertFalse(
            BankNotificationParser.parse(
                "ICICI Offers",
                "Exclusive deal! Get flat 10% off and cashback up to Rs.500"
            ).isValidTransaction
        )
        assertFalse(
            BankNotificationParser.parse(
                "SBI Alert",
                "Your UPI transaction of Rs.900.00 has failed due to insufficient balance"
            ).isValidTransaction
        )
        assertFalse(
            BankNotificationParser.parse(
                "PhonePe",
                "Rahul has requested Rs.500.00 on UPI"
            ).isValidTransaction
        )
    }

    @Test
    fun parsesKotakAndGpayIncomingCredits() {
        val kotak = BankNotificationParser.parse(
            title = "Kotak Bank - ₹2,000 received from G SAVITHA KUM",
            body = "Amount credited to XX6272. Check out details.",
            packageName = "com.msf.kbank.mobile"
        )
        assertTrue(kotak.isValidTransaction)
        assertEquals("credit", kotak.type)
        assertEquals(2000.0, kotak.amount ?: 0.0, 0.01)
        assertEquals("Kotak Mahindra Bank", kotak.bankName)
        assertEquals("XXXX6272", kotak.accountNumberMasked)

        val gpay = BankNotificationParser.parse(
            title = "GPay - G SAVITHA KUMARI paid you ₹2,000.00",
            body = "Tap to view.",
            packageName = "com.google.android.apps.nbu.paisa.user"
        )
        assertTrue(gpay.isValidTransaction)
        assertEquals("credit", gpay.type)
        assertEquals(2000.0, gpay.amount ?: 0.0, 0.01)
        assertEquals("G SAVITHA KUMARI", gpay.counterparty)
    }

    @Test
    fun parsesPaymentOfAndTransferredAndPromoFooterTransactions() {
        val phonepe = BankNotificationParser.parse(
            title = "PhonePe",
            body = "Payment of ₹500 to SWIGGY successful",
            packageName = "com.phonepe.app"
        )
        assertTrue(phonepe.isValidTransaction)
        assertEquals("debit", phonepe.type)
        assertEquals(500.0, phonepe.amount ?: 0.0, 0.01)

        val transfer = BankNotificationParser.parse(
            title = "Paytm",
            body = "₹1,200 transferred to Rahul Sharma via UPI",
            packageName = "net.one97.paytm"
        )
        assertTrue(transfer.isValidTransaction)
        assertEquals("debit", transfer.type)
        assertEquals(1200.0, transfer.amount ?: 0.0, 0.01)

        val withScratchCard = BankNotificationParser.parse(
            title = "Google Pay",
            body = "Paid ₹250 to Swiggy. You won a scratch card!",
            packageName = "com.google.android.apps.nbu.paisa.user"
        )
        assertTrue(withScratchCard.isValidTransaction)
        assertEquals("debit", withScratchCard.type)
        assertEquals(250.0, withScratchCard.amount ?: 0.0, 0.01)

        val purePromo = BankNotificationParser.parse(
            title = "Google Pay",
            body = "Congratulations! You won a scratch card worth Rs.50",
            packageName = "com.google.android.apps.nbu.paisa.user"
        )
        assertFalse(purePromo.isValidTransaction)
    }

    @Test
    fun parseBestCandidateExtractsEveningPaymentDespiteEarlierOtpInThread() {
        val (selectedBody, result) = BankNotificationParser.parseBestCandidate(
            title = "Messages - VM-KOTAKB",
            candidateBodies = listOf(
                "Sent Rs.180.00 from Kotak Bank AC X6272 to ZOMATO on 02-12-26. UPI Ref 556677889900.",
                "482910 is your OTP for Kotak Bank login.",
                "482910 is your OTP for Kotak Bank login. Sent Rs.180.00 from Kotak Bank AC X6272 to ZOMATO"
            ),
            packageName = "com.google.android.apps.messaging"
        )
        assertTrue(result.isValidTransaction)
        assertEquals("debit", result.type)
        assertEquals(180.0, result.amount ?: 0.0, 0.01)
        assertEquals("Kotak Mahindra Bank", result.bankName)
        assertEquals("XXXX6272", result.accountNumberMasked)
        assertTrue(selectedBody.contains("ZOMATO"))
    }
}
