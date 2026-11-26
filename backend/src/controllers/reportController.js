const ExcelJS = require('exceljs');
const { query } = require('../config/db');
const { buildStatementPdf } = require('../services/pdfGenerator');
const { computeUserInsights } = require('../services/insightsEngine');

async function getDailyReport(req, res, next) {
  try {
    const userId = req.user.id;
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : defaultMonth;
    const startDate = `${month}-01`;

    const { rows } = await query(
      `WITH days AS (
         SELECT generate_series(
           $2::date,
           ($2::date + INTERVAL '1 month' - INTERVAL '1 day')::date,
           INTERVAL '1 day'
         )::date AS day
       )
       SELECT
         TO_CHAR(d.day, 'YYYY-MM-DD') AS date,
         EXTRACT(DAY FROM d.day)::int AS day_of_month,
         COALESCE(SUM(CASE WHEN t.type = 'credit' THEN t.amount ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN t.type = 'debit' THEN t.amount ELSE 0 END), 0) AS expense
       FROM days d
       LEFT JOIN transactions t
         ON t.user_id = $1
         AND DATE(t.transaction_date) = d.day
       GROUP BY d.day
       ORDER BY d.day ASC`,
      [userId, startDate]
    );

    const days = rows.map((r) => ({
      date: r.date,
      dayOfMonth: r.day_of_month,
      income: Number(r.income || 0),
      expense: Number(r.expense || 0),
    }));

    const totalIncome = days.reduce((sum, d) => sum + d.income, 0);
    const totalExpense = days.reduce((sum, d) => sum + d.expense, 0);

    return res.json({
      month,
      totalIncome: Math.round(totalIncome * 100) / 100,
      totalExpense: Math.round(totalExpense * 100) / 100,
      days,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMonthlyReport(req, res, next) {
  try {
    const userId = req.user.id;
    const defaultYear = String(new Date().getFullYear());
    const year = /^\d{4}$/.test(req.query.year || '') ? req.query.year : defaultYear;
    const startDate = `${year}-01-01`;

    const { rows } = await query(
      `WITH months AS (
         SELECT generate_series(
           $2::date,
           ($2::date + INTERVAL '11 months')::date,
           INTERVAL '1 month'
         )::date AS m_start
       )
       SELECT
         TO_CHAR(m.m_start, 'YYYY-MM') AS month,
         TO_CHAR(m.m_start, 'Mon') AS label,
         COALESCE(SUM(CASE WHEN t.type = 'credit' THEN t.amount ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN t.type = 'debit' THEN t.amount ELSE 0 END), 0) AS expense
       FROM months m
       LEFT JOIN transactions t
         ON t.user_id = $1
         AND DATE_TRUNC('month', t.transaction_date)::date = m.m_start
       GROUP BY m.m_start
       ORDER BY m.m_start ASC`,
      [userId, startDate]
    );

    const months = rows.map((r) => ({
      month: r.month,
      label: r.label,
      income: Number(r.income || 0),
      expense: Number(r.expense || 0),
    }));

    const totalIncome = months.reduce((sum, m) => sum + m.income, 0);
    const totalExpense = months.reduce((sum, m) => sum + m.expense, 0);

    return res.json({
      year,
      totalIncome: Math.round(totalIncome * 100) / 100,
      totalExpense: Math.round(totalExpense * 100) / 100,
      months,
    });
  } catch (err) {
    return next(err);
  }
}

async function getCategoryReport(req, res, next) {
  try {
    const userId = req.user.id;
    const { startDate, endDate, type = 'debit' } = req.query;
    const txType = type === 'credit' ? 'credit' : 'debit';

    const conditions = ['t.user_id = $1', 't.type = $2'];
    const params = [userId, txType];
    let idx = 3;

    if (startDate) {
      conditions.push(`DATE(t.transaction_date) >= $${idx++}`);
      params.push(startDate);
    }
    if (endDate) {
      conditions.push(`DATE(t.transaction_date) <= $${idx++}`);
      params.push(endDate);
    }

    const { rows } = await query(
      `SELECT
         COALESCE(c.id, 0) AS category_id,
         COALESCE(c.name, 'Others') AS category_name,
         COALESCE(c.color, '#64748b') AS category_color,
         COUNT(t.id)::int AS transaction_count,
         COALESCE(SUM(t.amount), 0) AS total_amount
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY c.id, c.name, c.color
       ORDER BY total_amount DESC`,
      params
    );

    const grandTotal = rows.reduce((sum, r) => sum + Number(r.total_amount || 0), 0);

    return res.json({
      type: txType,
      grandTotal: Math.round(grandTotal * 100) / 100,
      categories: rows.map((r) => {
        const totalAmount = Number(r.total_amount || 0);
        return {
          categoryId: r.category_id,
          categoryName: r.category_name,
          color: r.category_color,
          transactionCount: r.transaction_count,
          totalAmount,
          percentage: grandTotal > 0 ? Math.round((totalAmount / grandTotal) * 1000) / 10 : 0,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function fetchTransactionsForExport(userId, filters) {
  const { startDate, endDate, type, bankAccountId } = filters;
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
  if (startDate) {
    conditions.push(`DATE(t.transaction_date) >= $${idx++}`);
    params.push(startDate);
  }
  if (endDate) {
    conditions.push(`DATE(t.transaction_date) <= $${idx++}`);
    params.push(endDate);
  }

  const { rows } = await query(
    `SELECT t.*, COALESCE(c.name, 'Others') AS category_name
     FROM transactions t
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY t.transaction_date DESC, t.id DESC`,
    params
  );
  return rows;
}

function escapeCsvCell(val) {
  const str = String(val === null || val === undefined ? '' : val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function exportCsv(req, res, next) {
  try {
    const rows = await fetchTransactionsForExport(req.user.id, req.query || {});
    const headers = [
      'ID',
      'Date',
      'Type',
      'Amount',
      'Bank Name',
      'Account Number',
      'Category',
      'Counterparty',
      'UPI Reference',
      'Payment App',
      'Source',
      'Description',
    ];

    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push(
        [
          r.id,
          new Date(r.transaction_date).toISOString(),
          r.type,
          Number(r.amount).toFixed(2),
          r.bank_name,
          r.account_number_masked,
          r.category_name,
          r.counterparty,
          r.upi_reference,
          r.payment_app,
          r.source,
          r.description,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cashcue-transactions.csv"');
    return res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (err) {
    return next(err);
  }
}

async function exportExcel(req, res, next) {
  try {
    const rows = await fetchTransactionsForExport(req.user.id, req.query || {});
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CashCue';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Transactions');
    sheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Date & Time', key: 'date', width: 22 },
      { header: 'Type', key: 'type', width: 10 },
      { header: 'Amount (INR)', key: 'amount', width: 15 },
      { header: 'Bank Name', key: 'bankName', width: 22 },
      { header: 'Account', key: 'account', width: 14 },
      { header: 'Category', key: 'category', width: 18 },
      { header: 'Counterparty', key: 'counterparty', width: 24 },
      { header: 'UPI Reference', key: 'upiReference', width: 20 },
      { header: 'Payment App', key: 'paymentApp', width: 15 },
      { header: 'Source', key: 'source', width: 14 },
      { header: 'Description', key: 'description', width: 32 },
    ];

    sheet.getRow(1).font = { bold: true };

    for (const r of rows) {
      sheet.addRow({
        id: r.id,
        date: new Date(r.transaction_date).toISOString().replace('T', ' ').slice(0, 19),
        type: r.type.toUpperCase(),
        amount: Number(r.amount),
        bankName: r.bank_name,
        account: r.account_number_masked,
        category: r.category_name,
        counterparty: r.counterparty || '',
        upiReference: r.upi_reference || '',
        paymentApp: r.payment_app || '',
        source: r.source,
        description: r.description || '',
      });
    }

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="cashcue-transactions.xlsx"');
    await workbook.xlsx.write(res);
    return res.end();
  } catch (err) {
    return next(err);
  }
}

async function exportPdf(req, res, next) {
  try {
    const [rows, userRes] = await Promise.all([
      fetchTransactionsForExport(req.user.id, req.query || {}),
      query('SELECT full_name, email FROM users WHERE id = $1', [req.user.id]),
    ]);
    const userRow = userRes.rows[0] || {};
    const pdfBuffer = buildStatementPdf({
      user: { fullName: userRow.full_name || 'User', email: userRow.email || '' },
      rows,
      filters: req.query || {},
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="cashcue-statement.pdf"');
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

async function getInsights(req, res, next) {
  try {
    const insights = await computeUserInsights(req.user.id, req.query?.month);
    return res.json(insights);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDailyReport,
  getMonthlyReport,
  getCategoryReport,
  exportCsv,
  exportExcel,
  exportPdf,
  getInsights,
};
