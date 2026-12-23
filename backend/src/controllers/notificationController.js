const { query } = require('../config/db');
const { parseBankNotification } = require('../services/notificationParser');
const { detectCategory } = require('../services/categoryDetector');
const { publishUserEvent } = require('../services/realtimeBus');

async function logNotification({ userId, packageName, title, body, status, reason, transactionId = null }) {
  await query(
    `INSERT INTO notification_logs (user_id, package_name, title, body, status, reason, transaction_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, packageName || '', title || '', body || '', status, reason || '', transactionId]
  );
}

async function previewNotification(req, res) {
  const { title = '', body = '', packageName = '', receivedAt = null } = req.body || {};
  const result = parseBankNotification({ title, body, packageName, receivedAt });
  return res.json(result);
}

async function ingestNotification(req, res, next) {
  try {
    const userId = req.user.id;
    const { title = '', body = '', packageName = '', receivedAt = null } = req.body || {};

    if (!String(body).trim() && !String(title).trim()) {
      return res.status(400).json({ error: 'Notification title or body is required' });
    }

    const parsed = parseBankNotification({ title, body, packageName, receivedAt });
    if (!parsed.isValidTransaction) {
      await logNotification({
        userId,
        packageName,
        title,
        body: body || title,
        status: 'ignored',
        reason: parsed.reason,
      });
      return res.status(200).json({
        processed: false,
        status: 'ignored',
        reason: parsed.reason,
      });
    }

    const d = parsed.data;
    const maskedAcc = d.accountNumberMasked || 'XXXX0000';

    // Check existing bank account match
    let bankAccount = null;
    if (d.accountNumberMasked) {
      const exactRes = await query(
        `SELECT * FROM bank_accounts
         WHERE user_id = $1 AND LOWER(bank_name) = LOWER($2) AND account_number_masked = $3
         LIMIT 1`,
        [userId, d.bankName, d.accountNumberMasked]
      );
      bankAccount = exactRes.rows[0] || null;
    }

    if (!bankAccount && d.bankName !== 'Unknown Bank') {
      const bankOnlyRes = await query(
        `SELECT * FROM bank_accounts
         WHERE user_id = $1 AND LOWER(bank_name) = LOWER($2)
         ORDER BY id ASC
         LIMIT 1`,
        [userId, d.bankName]
      );
      bankAccount = bankOnlyRes.rows[0] || null;
    }

    if (bankAccount && !bankAccount.tracking_enabled) {
      await logNotification({
        userId,
        packageName,
        title,
        body: body || title,
        status: 'tracking_disabled',
        reason: `Tracking disabled for ${bankAccount.bank_name}`,
      });
      return res.status(200).json({
        processed: false,
        status: 'tracking_disabled',
        reason: `Tracking disabled for ${bankAccount.bank_name}`,
      });
    }

    if (!bankAccount && d.bankName !== 'Unknown Bank') {
      const createdBank = await query(
        `INSERT INTO bank_accounts (user_id, bank_name, account_number_masked, account_type, tracking_enabled)
         VALUES ($1, $2, $3, 'Savings', TRUE)
         ON CONFLICT (user_id, bank_name, account_number_masked) DO UPDATE SET updated_at = NOW()
         RETURNING *`,
        [userId, d.bankName, maskedAcc]
      );
      bankAccount = createdBank.rows[0];
    }

    const categoryId = await detectCategory(userId, {
      counterparty: d.counterparty,
      description: '',
      rawNotification: d.rawNotification,
      type: d.type,
    });

function isGenericCounterparty(counterparty, bankName) {
  const norm = String(counterparty || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!norm) return true;
  const normBank = String(bankName || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (normBank && norm === normBank) return true;
  return norm === 'unknown bank' || norm === 'bank' || norm === 'upi';
}

function isCounterpartyCompatible(a, b, bankNameA, bankNameB) {
  if (isGenericCounterparty(a, bankNameA) || isGenericCounterparty(b, bankNameB)) {
    return true;
  }
  const normA = String(a || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const normB = String(b || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return normA === normB || normA.startsWith(normB) || normB.startsWith(normA);
}

function isBankPlusUpiCompanionPair(existing, incoming) {
  const existingUnknown = !existing.bank_name || existing.bank_name === 'Unknown Bank';
  const incomingUnknown = !incoming.bankName || incoming.bankName === 'Unknown Bank';
  // One alert is from the bank app/SMS and the companion alert is from a UPI app (Unknown Bank)
  return existingUnknown !== incomingUnknown;
}

function isSameBankMultiChannelDuplicate(existing, incoming) {
  const existingUnknown = !existing.bank_name || existing.bank_name === 'Unknown Bank';
  const incomingUnknown = !incoming.bankName || incoming.bankName === 'Unknown Bank';
  if (existingUnknown || incomingUnknown) return false;

  if (existing.bank_name.trim().toLowerCase() !== incoming.bankName.trim().toLowerCase()) {
    return false;
  }

  const existingAcc = String(existing.account_number_masked || '').trim().toLowerCase();
  const incomingAcc = String(incoming.accountNumberMasked || '').trim().toLowerCase();
  if (
    existingAcc &&
    incomingAcc &&
    existingAcc !== 'xxxx0000' &&
    incomingAcc !== 'xxxx0000' &&
    existingAcc !== incomingAcc
  ) {
    return false;
  }

  const existingGeneric = isGenericCounterparty(existing.counterparty, existing.bank_name);
  const incomingGeneric = isGenericCounterparty(incoming.counterparty, incoming.bankName);
  // Only merge same-bank alerts without a shared reference when one alert is generic/blank
  // (e.g. bank app alert without sender name) and the companion alert carries the specific counterparty.
  // This preserves genuine back-to-back payments from the same person.
  return existingGeneric !== incomingGeneric;
}

function isSameReferenceMatch(existing, incoming) {
  const existingRef = String(existing.upi_reference || '').trim().toLowerCase();
  const incomingRef = String(incoming.upiReference || '').trim().toLowerCase();
  return existingRef.length >= 6 && incomingRef.length >= 6 && existingRef === incomingRef;
}

function pickRicherCounterparty(existing, incoming) {
  const existingGeneric = isGenericCounterparty(existing.counterparty, existing.bank_name);
  const incomingGeneric = isGenericCounterparty(incoming.counterparty, incoming.bankName);
  if (existingGeneric && !incomingGeneric) return incoming.counterparty;
  if (!existingGeneric && incomingGeneric) return existing.counterparty;
  if (incoming.counterparty && incoming.counterparty.length > (existing.counterparty || '').length) {
    return incoming.counterparty;
  }
  return existing.counterparty || incoming.counterparty || '';
}

    // Deduplicate companion & multi-channel notifications (same reference, Bank+UPI pair within 30s, or same-bank multi-channel within 90s)
    const incomingRef = String(d.upiReference || '').trim();
    const companionRes = await query(
      `SELECT *, ABS(EXTRACT(EPOCH FROM (transaction_date - $4::timestamptz))) AS diff_seconds
       FROM transactions
       WHERE user_id = $1
         AND source = 'notification'
         AND type = $2
         AND amount = $3
         AND (
           ABS(EXTRACT(EPOCH FROM (transaction_date - $4::timestamptz))) <= 90
           OR ($5 <> '' AND LOWER(upi_reference) = LOWER($5))
         )
       ORDER BY id DESC
       LIMIT 10`,
      [userId, d.type, d.amount, d.transactionDate, incomingRef]
    );

    let mergeReason = 'Merged companion app notification';
    const companionMatch = companionRes.rows.find((row) => {
      if (isSameReferenceMatch(row, d)) {
        mergeReason = 'Merged duplicate reference notification';
        return true;
      }
      const diffSec = Number(row.diff_seconds || 0);
      if (
        diffSec <= 30 &&
        isBankPlusUpiCompanionPair(row, d) &&
        isCounterpartyCompatible(row.counterparty, d.counterparty, row.bank_name, d.bankName)
      ) {
        mergeReason = 'Merged companion app notification';
        return true;
      }
      if (diffSec <= 90 && isSameBankMultiChannelDuplicate(row, d)) {
        mergeReason = 'Merged multi-channel bank notification';
        return true;
      }
      return false;
    });

    if (companionMatch) {
      const existing = companionMatch;
      const nextBankId = existing.bank_account_id || (bankAccount ? bankAccount.id : null);
      const nextBankName =
        existing.bank_name === 'Unknown Bank' && d.bankName !== 'Unknown Bank'
          ? d.bankName
          : existing.bank_name;
      const nextMasked = existing.account_number_masked || d.accountNumberMasked || '';
      const nextUpiRef = existing.upi_reference || d.upiReference || '';
      const nextPaymentApp =
        (!existing.payment_app || existing.payment_app === 'Bank SMS' || existing.payment_app === 'UPI') &&
        d.paymentApp
          ? d.paymentApp
          : existing.payment_app;
      const nextCounterparty = pickRicherCounterparty(existing, d);
      const nextDescription = nextCounterparty
        ? `${existing.type === 'debit' ? 'Paid to' : 'Received from'} ${nextCounterparty}`
        : existing.description;

      await query(
        `UPDATE transactions
         SET bank_account_id = $1,
             bank_name = $2,
             account_number_masked = $3,
             upi_reference = $4,
             payment_app = $5,
             counterparty = $6,
             description = $7,
             updated_at = NOW()
         WHERE id = $8`,
        [
          nextBankId,
          nextBankName,
          nextMasked,
          nextUpiRef,
          nextPaymentApp,
          nextCounterparty,
          nextDescription,
          existing.id,
        ]
      );

      await logNotification({
        userId,
        packageName,
        title,
        body: body || title,
        status: 'duplicate',
        reason: mergeReason,
        transactionId: existing.id,
      });

      const mergedRes = await query(
        `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
         FROM transactions t
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.id = $1`,
        [existing.id]
      );
      const row = mergedRes.rows[0];
      const mergedTx = {
        id: row.id,
        type: row.type,
        amount: Number(row.amount),
        bankAccountId: row.bank_account_id,
        bankName: row.bank_name,
        accountNumberMasked: row.account_number_masked,
        categoryId: row.category_id,
        categoryName: row.category_name || 'Others',
        categoryColor: row.category_color || '#64748b',
        transactionDate: row.transaction_date,
        upiReference: row.upi_reference,
        counterparty: row.counterparty,
        paymentApp: row.payment_app,
        description: row.description,
        source: row.source,
        rawNotification: row.raw_notification,
      };
      await publishUserEvent(userId, { kind: 'transaction_updated', transaction: mergedTx });
      return res.status(200).json({
        processed: false,
        status: 'duplicate',
        reason: mergeReason,
        transaction: mergedTx,
      });
    }

    try {
      const insertRes = await query(
        `INSERT INTO transactions (
          user_id, bank_account_id, category_id, type, amount, bank_name,
          account_number_masked, transaction_date, upi_reference, counterparty,
          payment_app, description, source, raw_notification, notification_hash
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'notification', $13, $14)
        RETURNING *`,
        [
          userId,
          bankAccount ? bankAccount.id : null,
          categoryId,
          d.type,
          d.amount,
          d.bankName,
          d.accountNumberMasked || (bankAccount ? bankAccount.account_number_masked : ''),
          d.transactionDate,
          d.upiReference,
          d.counterparty,
          d.paymentApp,
          d.counterparty ? `${d.type === 'debit' ? 'Paid to' : 'Received from'} ${d.counterparty}` : `${d.bankName} ${d.type}`,
          d.rawNotification,
          d.notificationHash,
        ]
      );

      const tx = insertRes.rows[0];
      await logNotification({
        userId,
        packageName,
        title,
        body: body || title,
        status: 'processed',
        reason: 'Transaction recorded',
        transactionId: tx.id,
      });

      const detailRes = await query(
        `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
         FROM transactions t
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.id = $1`,
        [tx.id]
      );
      const row = detailRes.rows[0];
      const createdTx = {
        id: row.id,
        type: row.type,
        amount: Number(row.amount),
        bankAccountId: row.bank_account_id,
        bankName: row.bank_name,
        accountNumberMasked: row.account_number_masked,
        categoryId: row.category_id,
        categoryName: row.category_name || 'Others',
        categoryColor: row.category_color || '#64748b',
        transactionDate: row.transaction_date,
        upiReference: row.upi_reference,
        counterparty: row.counterparty,
        paymentApp: row.payment_app,
        description: row.description,
        source: row.source,
        rawNotification: row.raw_notification,
      };
      await publishUserEvent(userId, { kind: 'transaction_created', transaction: createdTx });

      return res.status(201).json({
        processed: true,
        status: 'processed',
        transaction: createdTx,
      });
    } catch (insertErr) {
      if (insertErr.code === '23505') {
        await logNotification({
          userId,
          packageName,
          title,
          body: body || title,
          status: 'duplicate',
          reason: 'Duplicate transaction notification',
        });
        return res.status(200).json({
          processed: false,
          status: 'duplicate',
          reason: 'Duplicate transaction notification',
        });
      }
      throw insertErr;
    }
  } catch (err) {
    return next(err);
  }
}

async function getNotificationLogs(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT id, package_name, title, body, status, reason, transaction_id, received_at
       FROM notification_logs
       WHERE user_id = $1
       ORDER BY received_at DESC, id DESC
       LIMIT 50`,
      [req.user.id]
    );
    return res.json({
      logs: rows.map((r) => ({
        id: r.id,
        packageName: r.package_name,
        title: r.title,
        body: r.body,
        status: r.status,
        reason: r.reason,
        transactionId: r.transaction_id,
        receivedAt: r.received_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  previewNotification,
  ingestNotification,
  getNotificationLogs,
};
