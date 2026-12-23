const { query } = require('../config/db');

async function getDashboardSummary(req, res, next) {
  try {
    const userId = req.user.id;

    const totalsResult = await query(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE 0 END), 0) AS total_income,
        COALESCE(SUM(CASE WHEN type = 'debit' THEN amount ELSE 0 END), 0) AS total_expenses,
        COALESCE(SUM(CASE WHEN type = 'credit' AND DATE(transaction_date) = CURRENT_DATE THEN amount ELSE 0 END), 0) AS today_income,
        COALESCE(SUM(CASE WHEN type = 'debit' AND DATE(transaction_date) = CURRENT_DATE THEN amount ELSE 0 END), 0) AS today_expenses,
        COALESCE(SUM(CASE WHEN type = 'credit' AND DATE_TRUNC('month', transaction_date) = DATE_TRUNC('month', CURRENT_DATE) THEN amount ELSE 0 END), 0) AS monthly_income,
        COALESCE(SUM(CASE WHEN type = 'debit' AND DATE_TRUNC('month', transaction_date) = DATE_TRUNC('month', CURRENT_DATE) THEN amount ELSE 0 END), 0) AS monthly_expenses
       FROM transactions
       WHERE user_id = $1`,
      [userId]
    );

    const recentResult = await query(
      `SELECT t.*, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1
       ORDER BY t.transaction_date DESC, t.id DESC
       LIMIT 10`,
      [userId]
    );

    const chartResult = await query(
      `WITH months AS (
         SELECT generate_series(
           DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months',
           DATE_TRUNC('month', CURRENT_DATE),
           INTERVAL '1 month'
         ) AS month_start
       )
       SELECT
         TO_CHAR(m.month_start, 'YYYY-MM') AS month,
         TO_CHAR(m.month_start, 'Mon YY') AS label,
         COALESCE(SUM(CASE WHEN t.type = 'credit' THEN t.amount ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN t.type = 'debit' THEN t.amount ELSE 0 END), 0) AS expense
       FROM months m
       LEFT JOIN transactions t
         ON t.user_id = $1
         AND DATE_TRUNC('month', t.transaction_date) = m.month_start
       GROUP BY m.month_start
       ORDER BY m.month_start ASC`,
      [userId]
    );

    const totals = totalsResult.rows[0];
    const totalIncome = Number(totals.total_income || 0);
    const totalExpenses = Number(totals.total_expenses || 0);

    return res.json({
      totalIncome,
      totalExpenses,
      netBalance: Math.round((totalIncome - totalExpenses) * 100) / 100,
      todayIncome: Number(totals.today_income || 0),
      todayExpenses: Number(totals.today_expenses || 0),
      monthlyIncome: Number(totals.monthly_income || 0),
      monthlyExpenses: Number(totals.monthly_expenses || 0),
      recentTransactions: recentResult.rows.map((r) => ({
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
        upiReference: r.upi_reference,
        counterparty: r.counterparty,
        paymentApp: r.payment_app,
        description: r.description,
        source: r.source,
      })),
      monthlyChart: chartResult.rows.map((r) => ({
        month: r.month,
        label: r.label,
        income: Number(r.income || 0),
        expense: Number(r.expense || 0),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getDashboardSummary };
