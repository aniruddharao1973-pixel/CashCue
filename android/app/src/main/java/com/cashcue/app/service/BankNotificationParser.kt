package com.cashcue.app.service

data class ParsedBankTransaction(
    val type: String,
    val amount: Double,
    val bankName: String,
    val accountNumberMasked: String,
    val upiReference: String,
    val counterparty: String
)

data class NotificationParseResult(
    val isValidTransaction: Boolean,
    val reason: String,
    val data: ParsedBankTransaction? = null
) {
    val type: String? get() = data?.type
    val amount: Double? get() = data?.amount
    val bankName: String? get() = data?.bankName
    val accountNumberMasked: String? get() = data?.accountNumberMasked
    val upiReference: String? get() = data?.upiReference
    val counterparty: String? get() = data?.counterparty
}

object BankNotificationParser {
    private val hardIgnoreRules = listOf(
        "OTP or verification notification" to Regex("\\b(otp|one[\\s-]?time\\s*password|verification\\s*code|auth\\s*code|cvv|mpin|tpin|secret\\s*code)\\b", RegexOption.IGNORE_CASE),
        "Promotional or marketing notification" to Regex("\\b(win\\s+up\\s+to|cashback\\s+up\\s+to|apply\\s+now|pre[\\s-]?approved|exclusive\\s+deal|flat\\s+\\d+%\\s*off|refer\\s+and\\s+earn|loan\\s+offer|credit\\s+limit\\s+increase)\\b", RegexOption.IGNORE_CASE),
        "Failed or declined transaction notification" to Regex("\\b(failed|declined|unsuccessful|could\\s+not\\s+be\\s+processed|insufficient\\s+balance|expired|cancelled|rejected|timed\\s+out|unable\\s+to\\s+process)\\b", RegexOption.IGNORE_CASE),
        "UPI collect or payment request" to Regex("\\b(has\\s+requested|requested\\s+(?:rs\\.?|inr|₹)|payment\\s+request|collect\\s+request|approve\\s+request|mandate\\s+(?:created|paused|revoked)|autopay\\s+(?:registered|paused))\\b", RegexOption.IGNORE_CASE),
        "Bill reminder or scheduled alert" to Regex("\\b(due\\s+on|bill\\s+(?:is\\s+)?generated|payment\\s+reminder|upcoming\\s+emi|auto[\\s-]?debit\\s+scheduled|will\\s+be\\s+debited|statement\\s+is\\s+ready)\\b", RegexOption.IGNORE_CASE)
    )

    private val softPromoRegex = Regex(
        "\\b(offer|discount|reward\\s+points|congratulations|scratch\\s+card)\\b",
        RegexOption.IGNORE_CASE
    )

    private val bankPatterns = listOf(
        "HDFC Bank" to Regex("\\b(hdfc(?:\\s*bank)?)\\b", RegexOption.IGNORE_CASE),
        "State Bank of India" to Regex("\\b(sbi|state\\s*bank\\s*of\\s*india)\\b", RegexOption.IGNORE_CASE),
        "ICICI Bank" to Regex("\\b(icici(?:\\s*bank)?)\\b", RegexOption.IGNORE_CASE),
        "Axis Bank" to Regex("\\b(axis(?:\\s*bank)?)\\b", RegexOption.IGNORE_CASE),
        "Kotak Mahindra Bank" to Regex("\\b(kotak(?:\\s*mahindra)?(?:\\s*bank)?|kbank)\\b", RegexOption.IGNORE_CASE),
        "Punjab National Bank" to Regex("\\b(pnb|punjab\\s*national\\s*bank)\\b", RegexOption.IGNORE_CASE),
        "Bank of Baroda" to Regex("\\b(bob|bank\\s*of\\s*baroda)\\b", RegexOption.IGNORE_CASE),
        "Canara Bank" to Regex("\\b(canara(?:\\s*bank)?)\\b", RegexOption.IGNORE_CASE),
        "Union Bank of India" to Regex("\\b(union\\s*bank(?:\\s*of\\s*india)?)\\b", RegexOption.IGNORE_CASE),
        "IndusInd Bank" to Regex("\\b(indusind(?:\\s*bank)?)\\b", RegexOption.IGNORE_CASE),
        "IDFC First Bank" to Regex("\\b(idfc(?:\\s*first)?(?:\\s*bank)?)\\b", RegexOption.IGNORE_CASE),
        "Yes Bank" to Regex("\\b(yes\\s*bank)\\b", RegexOption.IGNORE_CASE),
        "Federal Bank" to Regex("\\b(federal\\s*bank)\\b", RegexOption.IGNORE_CASE),
        "Indian Bank" to Regex("\\b(indian\\s*bank)\\b", RegexOption.IGNORE_CASE),
        "RBL Bank" to Regex("\\b(rbl(?:\\s*bank)?)\\b", RegexOption.IGNORE_CASE),
        "HSBC Bank" to Regex("\\b(hsbc(?:\\s*bank)?)\\b", RegexOption.IGNORE_CASE),
        "Standard Chartered Bank" to Regex("\\b(standard\\s*chartered|scb)\\b", RegexOption.IGNORE_CASE),
        "Paytm Payments Bank" to Regex("\\b(paytm\\s*payments?\\s*bank)\\b", RegexOption.IGNORE_CASE),
        "Airtel Payments Bank" to Regex("\\b(airtel\\s*payments?\\s*bank)\\b", RegexOption.IGNORE_CASE),
        "Jio Payments Bank" to Regex("\\b(jio\\s*payments?\\s*bank)\\b", RegexOption.IGNORE_CASE),
        "Bank of India" to Regex("\\b(bank\\s*of\\s*india|boi)\\b", RegexOption.IGNORE_CASE)
    )

    private val primaryDebitRegex = Regex("\\b(?:a/?c|acct|account|card)[^.]{0,40}\\b(?:is\\s+)?(?:debited|deducted|charged|spent)\\b", RegexOption.IGNORE_CASE)
    private val primaryCreditRegex = Regex("\\b(?:a/?c|acct|account|card)[^.]{0,40}\\b(?:is\\s+)?(?:credited|deposited|refunded)\\b", RegexOption.IGNORE_CASE)
    private val incomingYouCreditRegex = Regex("\\b(?:has\\s+)?(?:paid|sent|transferred)\\s+you\\b|\\byou\\s+(?:received|got)\\b", RegexOption.IGNORE_CASE)
    private val debitRegex = Regex("\\b(debited|spent|paid|withdrawn|sent|deducted|purchase\\s+of|charged|payment\\s+(?:of|to|made|successful|completed)|transferred\\s+(?:to|from)|dr\\.?)\\b", RegexOption.IGNORE_CASE)
    private val creditRegex = Regex("\\b(credited|received|deposited|refunded|cr\\.?)\\b", RegexOption.IGNORE_CASE)

    private val amountPatterns = listOf(
        Regex("(?:rs\\.?|inr|₹)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)", RegexOption.IGNORE_CASE),
        Regex("([0-9][0-9,]*(?:\\.[0-9]{1,2})?)\\s*(?:rs\\.?|inr)\\b", RegexOption.IGNORE_CASE)
    )

    private val accountPatterns = listOf(
        Regex("\\b(?:a/?c|acct|account|card)(?:\\s*(?:no\\.?|number|ending(?:\\s+with|\\s+in)?))?\\s*[:\\-]?\\s*[xX*]*(\\d{3,4})\\b", RegexOption.IGNORE_CASE),
        Regex("\\b[xX*]{2,}(\\d{3,4})\\b")
    )

    private val refPatterns = listOf(
        Regex("(?:upi\\s*ref(?:\\s*no\\.?)?|upi\\s*id|utr|rrn|ref(?:\\s*no\\.?)?|txn\\s*id)\\s*[:.#-]?\\s*([A-Za-z0-9]{8,24})\\b", RegexOption.IGNORE_CASE),
        Regex("\\bUPI/(?:DR|CR)/([A-Za-z0-9]{8,24})\\b", RegexOption.IGNORE_CASE)
    )

    fun parseBestCandidate(
        title: String,
        candidateBodies: List<String>,
        packageName: String = ""
    ): Pair<String, NotificationParseResult> {
        val cleanedCandidates = candidateBodies
            .map { it.trim() }
            .filter { it.isNotBlank() }
            .distinct()

        if (cleanedCandidates.isEmpty()) {
            return "" to parse(title, "", packageName)
        }

        var firstResult: Pair<String, NotificationParseResult>? = null
        for (body in cleanedCandidates) {
            val res = parse(title, body, packageName)
            if (res.isValidTransaction) {
                return body to res
            }
            if (firstResult == null) {
                firstResult = body to res
            }
        }
        return firstResult ?: (cleanedCandidates.first() to parse(title, cleanedCandidates.first(), packageName))
    }

    fun parse(title: String, body: String, packageName: String = ""): NotificationParseResult {
        val fullText = "$title $body".replace(Regex("\\s+"), " ").trim()
        if (fullText.isEmpty()) {
            return NotificationParseResult(false, "Empty notification")
        }

        for ((reason, regex) in hardIgnoreRules) {
            if (regex.containsMatchIn(fullText)) {
                return NotificationParseResult(false, reason)
            }
        }

        val type = detectType(fullText)
        if (type == null) {
            if (softPromoRegex.containsMatchIn(fullText)) {
                return NotificationParseResult(false, "Promotional or marketing notification")
            }
            return NotificationParseResult(false, "Not a debit or credit transaction alert")
        }

        val amount = extractAmount(fullText)
            ?: return NotificationParseResult(false, "Transaction amount not found")

        val combinedForBank = "$fullText $packageName"
        val bankName = bankPatterns.firstOrNull { it.second.containsMatchIn(combinedForBank) }?.first
            ?: if (Regex("\\bbank\\b", RegexOption.IGNORE_CASE).containsMatchIn(title)) title.trim() else "Unknown Bank"

        val maskedAccount = accountPatterns.firstNotNullOfOrNull { regex ->
            regex.find(fullText)?.groupValues?.getOrNull(1)?.let { "XXXX${it.takeLast(4)}" }
        } ?: ""

        val upiRef = refPatterns.firstNotNullOfOrNull { regex ->
            regex.find(fullText)?.groupValues?.getOrNull(1)?.trim()
        } ?: ""

        val counterparty = extractCounterparty(fullText, type)

        return NotificationParseResult(
            isValidTransaction = true,
            reason = "Valid transaction extracted",
            data = ParsedBankTransaction(
                type = type,
                amount = amount,
                bankName = bankName,
                accountNumberMasked = maskedAccount,
                upiReference = upiRef,
                counterparty = counterparty
            )
        )
    }

    private fun detectType(text: String): String? {
        if (primaryDebitRegex.containsMatchIn(text)) return "debit"
        if (primaryCreditRegex.containsMatchIn(text)) return "credit"
        if (incomingYouCreditRegex.containsMatchIn(text)) return "credit"
        val d = debitRegex.find(text)
        val c = creditRegex.find(text)
        return when {
            d != null && c != null -> if (d.range.first <= c.range.first) "debit" else "credit"
            d != null -> "debit"
            c != null -> "credit"
            else -> null
        }
    }

    private fun extractAmount(text: String): Double? {
        for (regex in amountPatterns) {
            val match = regex.find(text) ?: continue
            val value = match.groupValues[1].replace(",", "").toDoubleOrNull()
            if (value != null && value > 0) {
                return kotlin.math.round(value * 100.0) / 100.0
            }
        }
        return null
    }

    private fun extractCounterparty(text: String, type: String): String {
        val slashMatch = Regex("\\bUPI/(?:DR|CR)/[A-Za-z0-9]+/([^/\\s;,.]+)", RegexOption.IGNORE_CASE).find(text)
        if (slashMatch != null) return slashMatch.groupValues[1].trim()

        val cleanedPrefixText = text.replace(
            Regex("^(?:gpay|google\\s*pay|phonepe|paytm|bhim(?:\\s*upi)?|amazon\\s*pay|cred|kotak(?:\\s*mahindra)?(?:\\s*bank)?|hdfc(?:\\s*bank)?|icici(?:\\s*bank)?|axis(?:\\s*bank)?|sbi)\\s*[-:|]\\s*", RegexOption.IGNORE_CASE),
            ""
        )
        if (type == "credit") {
            val beforePaidYou = Regex("^([A-Za-z0-9@._&\\-\\s]{2,50}?)\\s+(?:has\\s+)?(?:paid|sent|transferred)\\s+you\\b", RegexOption.IGNORE_CASE)
                .find(cleanedPrefixText)
            if (beforePaidYou != null) {
                val sender = beforePaidYou.groupValues[1].replace(Regex("\\s+"), " ").trim()
                if (sender.isNotBlank() && !Regex("^(someone|user|you)$", RegexOption.IGNORE_CASE).matches(sender)) {
                    return sender
                }
            }
        }

        val regex = if (type == "debit") {
            Regex("(?:paid\\s+to|sent\\s+to|transferred\\s+to|spent\\s+at|\\bto)\\s+(?!(?:rs\\.?|inr|₹)\\b)([A-Za-z0-9@._&\\-\\s]{2,40}?)(?=\\s+(?:on|via|ref|upi|utr|rrn|avl|bal|amount\\s+(?:credited|debited)|debited\\s+from|credited\\s+to)|[.;,\\n]|$)", RegexOption.IGNORE_CASE)
        } else {
            Regex("(?:received\\s+from|from\\s+vpa|\\bfrom)\\s+(?!(?:rs\\.?|inr|₹)\\b)([A-Za-z0-9@._&\\-\\s]{2,40}?)(?=\\s+(?:on|via|ref|upi|utr|rrn|avl|bal|amount\\s+(?:credited|debited)|credited\\s+to|debited\\s+from)|[.;,\\n]|$)", RegexOption.IGNORE_CASE)
        }
        val match = regex.find(text)
        if (match != null) {
            val cleaned = match.groupValues[1].replace(Regex("\\s+"), " ").trim()
            if (cleaned.isNotBlank() && !Regex("^(rs|inr|your|a/c|acct|account|upi|bank|view|details|check|tap|open|more|here|now|you)$", RegexOption.IGNORE_CASE).matches(cleaned)) {
                return cleaned
            }
        }

        val vpa = Regex("\\b([a-zA-Z0-9._-]+@[a-zA-Z0-9]+)\\b").find(text)
        return vpa?.groupValues?.get(1) ?: ""
    }
}
