const { query } = require('../config/db');
const { serializeTransaction } = require('./transactionController');

function normalizeMaskedAccount(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 4) {
    return `XXXX${digits.slice(-4)}`;
  }
  const cleaned = String(raw || '').trim().toUpperCase();
  return cleaned || 'XXXX0000';
}

function serializeBank(r) {
  return {
    id: r.id,
    bankName: r.bank_name,
    accountNumberMasked: r.account_number_masked,
    accountType: r.account_type,
    trackingEnabled: Boolean(r.tracking_enabled),
    transactionCount: Number(r.transaction_count || 0),
    totalCredit: Number(r.total_credit || 0),
    totalDebit: Number(r.total_debit || 0),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

async function listBanks(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT b.*,
              COUNT(t.id)::int AS transaction_count,
              COALESCE(SUM(CASE WHEN t.type = 'credit' THEN t.amount ELSE 0 END), 0) AS total_credit,
              COALESCE(SUM(CASE WHEN t.type = 'debit' THEN t.amount ELSE 0 END), 0) AS total_debit
       FROM bank_accounts b
       LEFT JOIN transactions t ON t.bank_account_id = b.id AND t.user_id = b.user_id
       WHERE b.user_id = $1
       GROUP BY b.id
       ORDER BY b.created_at DESC, b.id DESC`,
      [req.user.id]
    );
    return res.json({ banks: rows.map(serializeBank) });
  } catch (err) {
    return next(err);
  }
}

async function createBank(req, res, next) {
  try {
    const bankName = String(req.body.bankName || '').trim();
    const accountNumberMasked = normalizeMaskedAccount(req.body.accountNumberMasked);
    const accountType = String(req.body.accountType || 'Savings').trim();
    const trackingEnabled = req.body.trackingEnabled !== undefined ? Boolean(req.body.trackingEnabled) : true;

    if (!bankName) {
      return res.status(400).json({ error: 'Bank name is required' });
    }

    const { rows } = await query(
      `INSERT INTO bank_accounts (user_id, bank_name, account_number_masked, account_type, tracking_enabled)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.user.id, bankName, accountNumberMasked, accountType, trackingEnabled]
    );

    return res.status(201).json({ bank: serializeBank(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function updateBank(req, res, next) {
  try {
    const userId = req.user.id;
    const bankId = req.params.id;
    const existingRes = await query(
      'SELECT * FROM bank_accounts WHERE id = $1 AND user_id = $2',
      [bankId, userId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Bank account not found' });
    }
    const existing = existingRes.rows[0];

    const bankName =
      req.body.bankName !== undefined ? String(req.body.bankName).trim() : existing.bank_name;
    const accountNumberMasked =
      req.body.accountNumberMasked !== undefined
        ? normalizeMaskedAccount(req.body.accountNumberMasked)
        : existing.account_number_masked;
    const accountType =
      req.body.accountType !== undefined ? String(req.body.accountType).trim() : existing.account_type;
    const trackingEnabled =
      req.body.trackingEnabled !== undefined
        ? Boolean(req.body.trackingEnabled)
        : existing.tracking_enabled;

    if (!bankName) {
      return res.status(400).json({ error: 'Bank name cannot be empty' });
    }

    const { rows } = await query(
      `UPDATE bank_accounts
       SET bank_name = $1,
           account_number_masked = $2,
           account_type = $3,
           tracking_enabled = $4,
           updated_at = NOW()
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [bankName, accountNumberMasked, accountType, trackingEnabled, bankId, userId]
    );

    return res.json({ bank: serializeBank(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function toggleBankTracking(req, res, next) {
  try {
    const userId = req.user.id;
    const bankId = req.params.id;
    const existingRes = await query(
      'SELECT * FROM bank_accounts WHERE id = $1 AND user_id = $2',
      [bankId, userId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Bank account not found' });
    }

    const nextState =
      req.body && req.body.trackingEnabled !== undefined
        ? Boolean(req.body.trackingEnabled)
        : !existingRes.rows[0].tracking_enabled;

    const { rows } = await query(
      `UPDATE bank_accounts
       SET tracking_enabled = $1, updated_at = NOW()
       WHERE id = $2 AND user_id = $3
       RETURNING *`,
      [nextState, bankId, userId]
    );

    return res.json({ bank: serializeBank(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function getBankTransactions(req, res, next) {
  try {
    const userId = req.user.id;
    const bankId = req.params.id;

    const bankRes = await query(
      'SELECT * FROM bank_accounts WHERE id = $1 AND user_id = $2',
      [bankId, userId]
    );
    if (bankRes.rows.length === 0) {
      return res.status(404).json({ error: 'Bank account not found' });
    }

    const txRes = await query(
      `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.bank_account_id = $2
       ORDER BY t.transaction_date DESC, t.id DESC`,
      [userId, bankId]
    );

    return res.json({
      bank: serializeBank(bankRes.rows[0]),
      transactions: txRes.rows.map(serializeTransaction),
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteBank(req, res, next) {
  try {
    const { rowCount } = await query(
      'DELETE FROM bank_accounts WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Bank account not found' });
    }
    return res.json({ message: 'Bank account deleted successfully' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listBanks,
  createBank,
  updateBank,
  toggleBankTracking,
  getBankTransactions,
  deleteBank,
};
