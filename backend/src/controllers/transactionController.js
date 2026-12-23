const { query } = require('../config/db');
const { detectCategory } = require('../services/categoryDetector');
const { publishUserEvent } = require('../services/realtimeBus');

function serializeTransaction(r) {
  return {
    id: r.id,
    type: r.type,
    amount: Number(r.amount),
    bankAccountId: r.bank_account_id,
    bankName: r.bank_name,
    accountNumberMasked: r.account_number_masked,
    categoryId: r.category_id,
    categoryName: r.category_name || 'Others',
    categoryColor: r.category_color || '#64748b',
    categoryIcon: r.category_icon || 'tag',
    transactionDate: r.transaction_date,
    upiReference: r.upi_reference || '',
    counterparty: r.counterparty || '',
    paymentApp: r.payment_app || '',
    description: r.description || '',
    source: r.source,
    rawNotification: r.raw_notification || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

async function listTransactions(req, res, next) {
  try {
    const userId = req.user.id;
    const {
      type,
      search,
      startDate,
      endDate,
      bankAccountId,
      bankName,
      categoryId,
      page = 1,
      limit = 50,
    } = req.query;

    const conditions = ['t.user_id = $1'];
    const params = [userId];
    let idx = 2;

    if (type === 'credit' || type === 'debit') {
      conditions.push(`t.type = $${idx++}`);
      params.push(type);
    }

    if (bankAccountId) {
      conditions.push(`t.bank_account_id = $${idx++}`);
      params.push(parseInt(bankAccountId, 10));
    }

    if (bankName) {
      conditions.push(`LOWER(t.bank_name) = LOWER($${idx++})`);
      params.push(String(bankName).trim());
    }

    if (categoryId) {
      conditions.push(`t.category_id = $${idx++}`);
      params.push(parseInt(categoryId, 10));
    }

    if (startDate) {
      conditions.push(`DATE(t.transaction_date) >= $${idx++}`);
      params.push(startDate);
    }

    if (endDate) {
      conditions.push(`DATE(t.transaction_date) <= $${idx++}`);
      params.push(endDate);
    }

    if (search && String(search).trim()) {
      const pattern = `%${String(search).trim()}%`;
      conditions.push(
        `(t.counterparty ILIKE $${idx} OR t.bank_name ILIKE $${idx} OR t.upi_reference ILIKE $${idx} OR t.description ILIKE $${idx} OR COALESCE(c.name, '') ILIKE $${idx})`
      );
      params.push(pattern);
      idx++;
    }

    const whereClause = conditions.join(' AND ');
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const offset = (safePage - 1) * safeLimit;

    const countRes = await query(
      `SELECT
         COUNT(*)::int AS total_count,
         COALESCE(SUM(CASE WHEN t.type = 'credit' THEN t.amount ELSE 0 END), 0) AS total_credit,
         COALESCE(SUM(CASE WHEN t.type = 'debit' THEN t.amount ELSE 0 END), 0) AS total_debit
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE ${whereClause}`,
      params
    );

    const dataRes = await query(
      `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE ${whereClause}
       ORDER BY t.transaction_date DESC, t.id DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, safeLimit, offset]
    );

    const summary = countRes.rows[0];
    return res.json({
      transactions: dataRes.rows.map(serializeTransaction),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: summary.total_count,
        totalPages: Math.ceil(summary.total_count / safeLimit) || 1,
      },
      totals: {
        credit: Number(summary.total_credit || 0),
        debit: Number(summary.total_debit || 0),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getTransactionById(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.id = $1 AND t.user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    return res.json({ transaction: serializeTransaction(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function createTransaction(req, res, next) {
  try {
    const userId = req.user.id;
    const {
      type,
      amount,
      bankAccountId = null,
      bankName = '',
      accountNumberMasked = '',
      categoryId = null,
      transactionDate = null,
      upiReference = '',
      counterparty = '',
      paymentApp = 'Manual',
      description = '',
    } = req.body || {};

    if (type !== 'debit' && type !== 'credit') {
      return res.status(400).json({ error: 'Transaction type must be debit or credit' });
    }

    const numericAmount = parseFloat(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than zero' });
    }

    let resolvedBankId = bankAccountId ? parseInt(bankAccountId, 10) : null;
    let resolvedBankName = String(bankName || '').trim();
    let resolvedMasked = String(accountNumberMasked || '').trim();

    if (resolvedBankId) {
      const bankRes = await query(
        'SELECT * FROM bank_accounts WHERE id = $1 AND user_id = $2',
        [resolvedBankId, userId]
      );
      if (bankRes.rows.length === 0) {
        return res.status(404).json({ error: 'Selected bank account not found' });
      }
      resolvedBankName = resolvedBankName || bankRes.rows[0].bank_name;
      resolvedMasked = resolvedMasked || bankRes.rows[0].account_number_masked;
    }
    if (!resolvedBankName) resolvedBankName = 'Cash / Manual';

    let resolvedCategoryId = categoryId ? parseInt(categoryId, 10) : null;
    if (resolvedCategoryId) {
      const catRes = await query('SELECT id FROM categories WHERE id = $1 AND user_id = $2', [
        resolvedCategoryId,
        userId,
      ]);
      if (catRes.rows.length === 0) {
        return res.status(404).json({ error: 'Selected category not found' });
      }
    } else {
      resolvedCategoryId = await detectCategory(userId, {
        counterparty,
        description,
        rawNotification: '',
        type,
      });
    }

    const txDate = transactionDate ? new Date(transactionDate) : new Date();
    const safeDate = Number.isNaN(txDate.getTime()) ? new Date() : txDate;

    const { rows } = await query(
      `INSERT INTO transactions (
        user_id, bank_account_id, category_id, type, amount, bank_name,
        account_number_masked, transaction_date, upi_reference, counterparty,
        payment_app, description, source
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'manual')
      RETURNING id`,
      [
        userId,
        resolvedBankId,
        resolvedCategoryId,
        type,
        Math.round(numericAmount * 100) / 100,
        resolvedBankName,
        resolvedMasked,
        safeDate.toISOString(),
        String(upiReference || '').trim(),
        String(counterparty || '').trim(),
        String(paymentApp || 'Manual').trim(),
        String(description || '').trim(),
      ]
    );

    const detail = await query(
      `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.id = $1`,
      [rows[0].id]
    );

    const created = serializeTransaction(detail.rows[0]);
    await publishUserEvent(userId, { kind: 'transaction_created', transaction: created });
    return res.status(201).json({ transaction: created });
  } catch (err) {
    return next(err);
  }
}

async function updateTransaction(req, res, next) {
  try {
    const userId = req.user.id;
    const txId = req.params.id;

    const existingRes = await query(
      'SELECT * FROM transactions WHERE id = $1 AND user_id = $2',
      [txId, userId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    const existing = existingRes.rows[0];

    const body = req.body || {};
    const type = body.type !== undefined ? body.type : existing.type;
    if (type !== 'debit' && type !== 'credit') {
      return res.status(400).json({ error: 'Transaction type must be debit or credit' });
    }

    const amount = body.amount !== undefined ? parseFloat(body.amount) : Number(existing.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than zero' });
    }

    let bankAccountId =
      body.bankAccountId !== undefined
        ? body.bankAccountId
          ? parseInt(body.bankAccountId, 10)
          : null
        : existing.bank_account_id;
    let bankName = body.bankName !== undefined ? String(body.bankName).trim() : existing.bank_name;
    let accountNumberMasked =
      body.accountNumberMasked !== undefined
        ? String(body.accountNumberMasked).trim()
        : existing.account_number_masked;

    if (body.bankAccountId !== undefined && bankAccountId) {
      const bankRes = await query('SELECT * FROM bank_accounts WHERE id = $1 AND user_id = $2', [
        bankAccountId,
        userId,
      ]);
      if (bankRes.rows.length === 0) {
        return res.status(404).json({ error: 'Bank account not found' });
      }
      if (body.bankName === undefined) bankName = bankRes.rows[0].bank_name;
      if (body.accountNumberMasked === undefined) accountNumberMasked = bankRes.rows[0].account_number_masked;
    }

    const categoryId =
      body.categoryId !== undefined
        ? body.categoryId
          ? parseInt(body.categoryId, 10)
          : null
        : existing.category_id;

    if (categoryId) {
      const catRes = await query('SELECT id FROM categories WHERE id = $1 AND user_id = $2', [
        categoryId,
        userId,
      ]);
      if (catRes.rows.length === 0) {
        return res.status(404).json({ error: 'Category not found' });
      }
    }

    const transactionDate =
      body.transactionDate !== undefined
        ? new Date(body.transactionDate).toISOString()
        : existing.transaction_date;

    await query(
      `UPDATE transactions
       SET type = $1,
           amount = $2,
           bank_account_id = $3,
           bank_name = $4,
           account_number_masked = $5,
           category_id = $6,
           transaction_date = $7,
           upi_reference = $8,
           counterparty = $9,
           payment_app = $10,
           description = $11,
           updated_at = NOW()
       WHERE id = $12 AND user_id = $13`,
      [
        type,
        Math.round(amount * 100) / 100,
        bankAccountId,
        bankName || 'Unknown Bank',
        accountNumberMasked || '',
        categoryId,
        transactionDate,
        body.upiReference !== undefined ? String(body.upiReference).trim() : existing.upi_reference,
        body.counterparty !== undefined ? String(body.counterparty).trim() : existing.counterparty,
        body.paymentApp !== undefined ? String(body.paymentApp).trim() : existing.payment_app,
        body.description !== undefined ? String(body.description).trim() : existing.description,
        txId,
        userId,
      ]
    );

    const detail = await query(
      `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.id = $1`,
      [txId]
    );

    const updated = serializeTransaction(detail.rows[0]);
    await publishUserEvent(userId, { kind: 'transaction_updated', transaction: updated });
    return res.json({ transaction: updated });
  } catch (err) {
    return next(err);
  }
}

async function deleteTransaction(req, res, next) {
  try {
    const { rowCount } = await query(
      'DELETE FROM transactions WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    await publishUserEvent(req.user.id, { kind: 'transaction_deleted', transactionId: Number(req.params.id) });
    return res.json({ message: 'Transaction deleted successfully' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  serializeTransaction,
};
