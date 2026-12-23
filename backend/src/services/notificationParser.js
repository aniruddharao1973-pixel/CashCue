const crypto = require('crypto');

const HARD_IGNORE_PATTERNS = [
  { reason: 'OTP or verification notification', regex: /\b(otp|one[\s-]?time\s*password|verification\s*code|auth\s*code|cvv|mpin|tpin|secret\s*code)\b/i },
  { reason: 'Promotional or marketing notification', regex: /\b(win\s+up\s+to|cashback\s+up\s+to|apply\s+now|pre[\s-]?approved|exclusive\s+deal|flat\s+\d+%\s*off|refer\s+and\s+earn|loan\s+offer|credit\s+limit\s+increase)\b/i },
  { reason: 'Failed or declined transaction notification', regex: /\b(failed|declined|unsuccessful|could\s+not\s+be\s+processed|insufficient\s+balance|expired|cancelled|rejected|timed\s+out|unable\s+to\s+process)\b/i },
  { reason: 'UPI collect or payment request', regex: /\b(has\s+requested|requested\s+(?:rs\.?|inr|₹)|payment\s+request|collect\s+request|approve\s+request|mandate\s+(?:created|paused|revoked)|autopay\s+(?:registered|paused))\b/i },
  { reason: 'Bill reminder or scheduled alert', regex: /\b(due\s+on|bill\s+(?:is\s+)?generated|payment\s+reminder|upcoming\s+emi|auto[\s-]?debit\s+scheduled|will\s+be\s+debited|statement\s+is\s+ready)\b/i },
];

const SOFT_PROMO_REGEX = /\b(offer|discount|reward\s+points|congratulations|scratch\s+card)\b/i;

const BANK_PATTERNS = [
  { name: 'HDFC Bank', regex: /\b(hdfc(?:\s*bank)?)\b/i },
  { name: 'State Bank of India', regex: /\b(sbi|state\s*bank\s*of\s*india)\b/i },
  { name: 'ICICI Bank', regex: /\b(icici(?:\s*bank)?)\b/i },
  { name: 'Axis Bank', regex: /\b(axis(?:\s*bank)?)\b/i },
  { name: 'Kotak Mahindra Bank', regex: /\b(kotak(?:\s*mahindra)?(?:\s*bank)?|kbank)\b/i },
  { name: 'Punjab National Bank', regex: /\b(pnb|punjab\s*national\s*bank)\b/i },
  { name: 'Bank of Baroda', regex: /\b(bob|bank\s*of\s*baroda)\b/i },
  { name: 'Canara Bank', regex: /\b(canara(?:\s*bank)?)\b/i },
  { name: 'Union Bank of India', regex: /\b(union\s*bank(?:\s*of\s*india)?)\b/i },
  { name: 'IndusInd Bank', regex: /\b(indusind(?:\s*bank)?)\b/i },
  { name: 'IDFC First Bank', regex: /\b(idfc(?:\s*first)?(?:\s*bank)?)\b/i },
  { name: 'Yes Bank', regex: /\b(yes\s*bank)\b/i },
  { name: 'Federal Bank', regex: /\b(federal\s*bank)\b/i },
  { name: 'Indian Bank', regex: /\b(indian\s*bank)\b/i },
  { name: 'RBL Bank', regex: /\b(rbl(?:\s*bank)?)\b/i },
  { name: 'HSBC Bank', regex: /\b(hsbc(?:\s*bank)?)\b/i },
  { name: 'Standard Chartered Bank', regex: /\b(standard\s*chartered|scb)\b/i },
  { name: 'Paytm Payments Bank', regex: /\b(paytm\s*payments?\s*bank)\b/i },
  { name: 'Airtel Payments Bank', regex: /\b(airtel\s*payments?\s*bank)\b/i },
  { name: 'Jio Payments Bank', regex: /\b(jio\s*payments?\s*bank)\b/i },
  { name: 'Bank of India', regex: /\b(bank\s*of\s*india|boi)\b/i },
];

const PAYMENT_APP_PATTERNS = [
  { name: 'Google Pay', regex: /(com\.google\.android\.apps\.nbu\.paisa\.user|\bgpay\b|\bgoogle\s*pay\b)/i },
  { name: 'PhonePe', regex: /(com\.phonepe\.app|\bphonepe\b)/i },
  { name: 'Paytm', regex: /(net\.one97\.paytm|\bpaytm\b)/i },
  { name: 'BHIM UPI', regex: /(in\.org\.npci\.upiapp|\bbhim\b)/i },
  { name: 'Amazon Pay', regex: /(in\.amazon\.mShop|\bamazon\s*pay\b)/i },
  { name: 'CRED', regex: /(com\.dreamplug\.androidapp|\bcred\b)/i },
];

const MONTHS = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function detectTransactionType(text) {
  const debitRegex = /\b(debited|spent|paid|withdrawn|sent|deducted|purchase\s+of|charged|payment\s+(?:of|to|made|successful|completed)|transferred\s+(?:to|from)|dr\.?)\b/i;
  const creditRegex = /\b(credited|received|deposited|refunded|cr\.?)\b/i;

  // Handle incoming peer-to-peer payment app alerts like "G SAVITHA KUMARI paid you ₹2,000.00"
  const incomingYouCredit = /\b(?:has\s+)?(?:paid|sent|transferred)\s+you\b|\byou\s+(?:received|got)\b/i;

  // Handle combined phrasing like "Your A/c XX1234 is debited by Rs.500 and credited to..."
  const primaryAccountDebit = /\b(?:a\/?c|acct|account|card)[^.]{0,40}\b(?:is\s+)?(?:debited|deducted|charged|spent)\b/i;
  const primaryAccountCredit = /\b(?:a\/?c|acct|account|card)[^.]{0,40}\b(?:is\s+)?(?:credited|deposited|refunded)\b/i;

  if (primaryAccountDebit.test(text)) return 'debit';
  if (primaryAccountCredit.test(text)) return 'credit';
  if (incomingYouCredit.test(text)) return 'credit';

  const debitMatch = text.match(debitRegex);
  const creditMatch = text.match(creditRegex);

  if (debitMatch && creditMatch) {
    return debitMatch.index <= creditMatch.index ? 'debit' : 'credit';
  }
  if (debitMatch) return 'debit';
  if (creditMatch) return 'credit';
  return null;
}

function extractAmount(text) {
  const patterns = [
    /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr)\b/i,
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const value = parseFloat(match[1].replace(/,/g, ''));
      if (Number.isFinite(value) && value > 0) {
        return Math.round(value * 100) / 100;
      }
    }
  }
  return null;
}

function extractBankName(title, body, packageName) {
  const combined = `${title || ''} ${body || ''} ${packageName || ''}`;
  for (const bank of BANK_PATTERNS) {
    if (bank.regex.test(combined)) {
      return bank.name;
    }
  }
  if (title && /\bbank\b/i.test(title)) {
    return title.replace(/[^A-Za-z0-9\s&-]/g, '').trim().slice(0, 80);
  }
  return 'Unknown Bank';
}

function extractMaskedAccount(text) {
  const patterns = [
    /\b(?:a\/?c|acct|account|card)(?:\s*(?:no\.?|number|ending(?:\s+with|\s+in)?))?\s*[:\-]?\s*[xX\*]*(\d{3,4})\b/i,
    /\b[xX\*]{2,}(\d{3,4})\b/,
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      return `XXXX${match[1].slice(-4)}`;
    }
  }
  return '';
}

function extractUpiReference(text) {
  const patterns = [
    /(?:upi\s*ref(?:\s*no\.?)?|upi\s*id|utr|rrn|ref(?:\s*no\.?)?|txn\s*id)\s*[:.#-]?\s*([A-Za-z0-9]{8,24})\b/i,
    /\bUPI\/(?:DR|CR)\/([A-Za-z0-9]{8,24})\b/i,
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return '';
}

function extractCounterparty(text, type) {
  // Check UPI slash format e.g. UPI/DR/123456789012/SWIGGY/HDFC
  const slashMatch = text.match(/\bUPI\/(?:DR|CR)\/[A-Za-z0-9]+\/([^\/\s;,.]+(?:[^\/\n]{0,30}))/i);
  if (slashMatch && slashMatch[1]) {
    return slashMatch[1].trim().slice(0, 120);
  }

  // Check VPA / UPI handle
  const vpaMatch = text.match(/\b([a-zA-Z0-9._-]+@[a-zA-Z0-9]+)\b/);

  const cleanedPrefixText = text.replace(
    /^(?:gpay|google\s*pay|phonepe|paytm|bhim(?:\s*upi)?|amazon\s*pay|cred|kotak(?:\s*mahindra)?(?:\s*bank)?|hdfc(?:\s*bank)?|icici(?:\s*bank)?|axis(?:\s*bank)?|sbi)\s*[-:|]\s*/i,
    ''
  );

  if (type === 'credit') {
    const beforePaidYou = cleanedPrefixText.match(
      /^([A-Za-z0-9@._&\-\s]{2,50}?)\s+(?:has\s+)?(?:paid|sent|transferred)\s+you\b/i
    );
    if (beforePaidYou && beforePaidYou[1]) {
      const cleanedSender = beforePaidYou[1].replace(/\s+/g, ' ').trim();
      if (cleanedSender && !/^(someone|user|you)$/i.test(cleanedSender)) {
        return cleanedSender.slice(0, 120);
      }
    }
  }

  const directionalPatterns = type === 'debit'
    ? [
        /(?:paid\s+to|sent\s+to|transferred\s+to|spent\s+at|purchase\s+at|to\s+vpa|\bto)\s+(?!(?:rs\.?|inr|₹)\b)([A-Za-z0-9@._&\-\s]{2,50}?)(?=\s+(?:on|via|ref|upi|utr|rrn|avl|bal|available|amount\s+(?:credited|debited)|debited\s+from|credited\s+to|if\s+not|from|using)|[.;,\n]|$)/i,
        /\bat\s+([A-Za-z0-9@._&\-\s]{2,45}?)(?=\s+(?:on|via|ref|upi|avl|bal)|[.;,\n]|$)/i,
      ]
    : [
        /(?:received\s+from|deposited\s+by|from\s+vpa|\bfrom)\s+(?!(?:rs\.?|inr|₹)\b)([A-Za-z0-9@._&\-\s]{2,50}?)(?=\s+(?:on|via|ref|upi|utr|rrn|avl|bal|available|amount\s+(?:credited|debited)|credited\s+to|debited\s+from|to|in)|[.;,\n]|$)/i,
        /\bcredited\s+by\s+(?!(?:rs\.?|inr|₹|\d)\b)([A-Za-z0-9@._&\-\s]{2,50}?)(?=\s+(?:on|via|ref|upi|utr|rrn|avl|bal|available|amount\s+(?:credited|debited)|credited\s+to|debited\s+from|to|in)|[.;,\n]|$)/i,
      ];

  for (const regex of directionalPatterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const cleaned = match[1].replace(/\s+/g, ' ').trim();
      if (cleaned && !/^(rs|inr|your|a\/c|acct|account|upi|bank|view|details|check|tap|open|more|here|now|you)$/i.test(cleaned)) {
        return cleaned.slice(0, 120);
      }
    }
  }

  if (vpaMatch && vpaMatch[1]) {
    return vpaMatch[1];
  }

  return '';
}

function extractTransactionDate(text, fallbackDate) {
  const fallback = fallbackDate ? new Date(fallbackDate) : new Date();
  const safeFallback = Number.isNaN(fallback.getTime()) ? new Date() : fallback;

  // Match dd-MMM-yy or dd-MMM-yyyy with optional time
  const monthNameMatch = text.match(/\b(\d{1,2})[-\/\s]([A-Za-z]{3})[-\/\s](\d{2,4})(?:\s*(?:at|,)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?/i);
  if (monthNameMatch) {
    const day = parseInt(monthNameMatch[1], 10);
    const mon = MONTHS[monthNameMatch[2].toLowerCase()];
    let year = parseInt(monthNameMatch[3], 10);
    if (year < 100) year += 2000;
    const hour = monthNameMatch[4] ? parseInt(monthNameMatch[4], 10) : safeFallback.getHours();
    const min = monthNameMatch[5] ? parseInt(monthNameMatch[5], 10) : safeFallback.getMinutes();
    const sec = monthNameMatch[6] ? parseInt(monthNameMatch[6], 10) : 0;
    if (mon !== undefined && day >= 1 && day <= 31) {
      const parsed = new Date(year, mon, day, hour, min, sec);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  }

  // Match dd-mm-yyyy or dd/mm/yy with optional time
  const numericMatch = text.match(/\b(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})(?:\s*(?:at|,)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?/i);
  if (numericMatch) {
    const day = parseInt(numericMatch[1], 10);
    const mon = parseInt(numericMatch[2], 10) - 1;
    let year = parseInt(numericMatch[3], 10);
    if (year < 100) year += 2000;
    const hour = numericMatch[4] ? parseInt(numericMatch[4], 10) : safeFallback.getHours();
    const min = numericMatch[5] ? parseInt(numericMatch[5], 10) : safeFallback.getMinutes();
    const sec = numericMatch[6] ? parseInt(numericMatch[6], 10) : 0;
    if (mon >= 0 && mon <= 11 && day >= 1 && day <= 31) {
      const parsed = new Date(year, mon, day, hour, min, sec);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  }

  return safeFallback;
}

function detectPaymentApp(text, packageName) {
  const combined = `${packageName || ''} ${text || ''}`;
  for (const app of PAYMENT_APP_PATTERNS) {
    if (app.regex.test(combined)) return app.name;
  }
  if (/\bupi\b/i.test(text)) return 'UPI';
  return 'Bank SMS';
}

function buildNotificationHash({
  type,
  amount,
  upiReference,
  bankName,
  accountNumberMasked,
  transactionDate,
  packageName,
  counterparty,
  title,
  body,
}) {
  const key = upiReference
    ? `${type}|${amount.toFixed(2)}|REF:${upiReference.toUpperCase()}`
    : `${type}|${amount.toFixed(2)}|${bankName}|${accountNumberMasked}|${packageName || ''}|${(counterparty || '').trim().toLowerCase()}|${(title || '').trim().toLowerCase().slice(0, 80)}|${(body || '').trim().toLowerCase().slice(0, 80)}|${Math.floor(transactionDate.getTime() / 5000)}`;
  return crypto.createHash('sha256').update(key).digest('hex');
}

function parseBankNotification({ title = '', body = '', packageName = '', receivedAt = null }) {
  const fullText = `${title} ${body}`.replace(/\s+/g, ' ').trim();
  if (!fullText) {
    return { isValidTransaction: false, reason: 'Empty notification', data: null };
  }

  for (const rule of HARD_IGNORE_PATTERNS) {
    if (rule.regex.test(fullText)) {
      return { isValidTransaction: false, reason: rule.reason, data: null };
    }
  }

  const type = detectTransactionType(fullText);
  if (!type) {
    if (SOFT_PROMO_REGEX.test(fullText)) {
      return {
        isValidTransaction: false,
        reason: 'Promotional or marketing notification',
        data: null,
      };
    }
    return {
      isValidTransaction: false,
      reason: 'Not a debit or credit transaction alert',
      data: null,
    };
  }

  const amount = extractAmount(fullText);
  if (!amount) {
    return {
      isValidTransaction: false,
      reason: 'Transaction amount not found',
      data: null,
    };
  }

  const bankName = extractBankName(title, body, packageName);
  const accountNumberMasked = extractMaskedAccount(fullText);
  const upiReference = extractUpiReference(fullText);
  const counterparty = extractCounterparty(fullText, type);
  const transactionDate = extractTransactionDate(fullText, receivedAt);
  const paymentApp = detectPaymentApp(fullText, packageName);
  const notificationHash = buildNotificationHash({
    type,
    amount,
    upiReference,
    bankName,
    accountNumberMasked,
    transactionDate,
    packageName,
    counterparty,
    title,
    body,
  });

  return {
    isValidTransaction: true,
    reason: 'Valid transaction extracted',
    data: {
      type,
      amount,
      bankName,
      accountNumberMasked,
      upiReference,
      counterparty,
      transactionDate: transactionDate.toISOString(),
      paymentApp,
      rawNotification: fullText,
      notificationHash,
    },
  };
}

module.exports = {
  parseBankNotification,
};
