const { query } = require('../config/db');

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

function median(numbers) {
  if (!numbers.length) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildPersona({ totalIncome, totalExpense, savingsRate, autoTrackedPct, leakCount, txCount }) {
  if (txCount === 0) {
    return {
      title: 'Fresh Ledger',
      emoji: '🌱',
      tagline: 'A clean slate ready for your automated bank & UPI flow.',
      accent: '#10b981',
    };
  }
  if (totalIncome > 0 && savingsRate >= 40) {
    return {
      title: 'The Wealth Vault',
      emoji: '🛡️',
      tagline: `You banked ${savingsRate}% of your inflow this month — elite discipline.`,
      accent: '#10b981',
    };
  }
  if (autoTrackedPct >= 75) {
    return {
      title: 'Autopilot Tracker',
      emoji: '⚡',
      tagline: `${autoTrackedPct}% of your ledger synced automatically without manual typing.`,
      accent: '#06b6d4',
    };
  }
  if (leakCount >= 2) {
    return {
      title: 'Micro-Spend Ninja',
      emoji: '☕',
      tagline: 'Frequent small UPI taps shape your month — spot leaks early to boost savings.',
      accent: '#f59e0b',
    };
  }
  if (totalExpense > totalIncome && totalExpense > 0) {
    return {
      title: 'Velocity Spender',
      emoji: '🚀',
      tagline: 'High transaction momentum this month. Keep an eye on top categories.',
      accent: '#fb7185',
    };
  }
  return {
    title: 'Balanced Flow',
    emoji: '💎',
    tagline: 'Steady inflow and controlled spending across your linked accounts.',
    accent: '#10b981',
  };
}

async function computeUserInsights(userId, monthParam) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const month = /^\d{4}-\d{2}$/.test(monthParam || '') ? monthParam : currentMonth;
  const monthStart = `${month}-01`;

  // 1. Fetch last 90 days of transactions for Money Leaks & Unusual Alerts
  const { rows: recentRows } = await query(
    `SELECT t.id, t.type, t.amount, t.counterparty, t.bank_name, t.source,
            t.transaction_date, COALESCE(c.name, 'Others') AS category_name,
            COALESCE(c.color, '#64748b') AS category_color
     FROM transactions t
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = $1
       AND t.transaction_date >= NOW() - INTERVAL '90 days'
     ORDER BY t.transaction_date DESC, t.id DESC`,
    [userId]
  );

  // 2. Money Leak Detector (last 60 days small/frequent debits)
  const cutoff60 = Date.now() - 60 * 86400000;
  const debits60 = recentRows.filter(
    (r) => r.type === 'debit' && new Date(r.transaction_date).getTime() >= cutoff60
  );
  const allDebitAmounts = debits60.map((r) => Number(r.amount || 0)).filter((a) => a > 0);
  const medDebit = median(allDebitAmounts);
  const leakCeiling = Math.max(500, medDebit * 1.35);

  const leakMap = new Map();
  for (const r of debits60) {
    const amt = Number(r.amount || 0);
    const label = (r.counterparty || '').trim() || r.category_name || 'Misc Spend';
    const key = label.toLowerCase();
    if (!leakMap.has(key)) {
      leakMap.set(key, {
        name: label,
        categoryName: r.category_name,
        categoryColor: r.category_color,
        count: 0,
        totalAmount: 0,
        smallCount: 0,
      });
    }
    const entry = leakMap.get(key);
    entry.count += 1;
    entry.totalAmount += amt;
    if (amt <= leakCeiling) {
      entry.smallCount += 1;
    }
  }

  const leakCandidates = Array.from(leakMap.values())
    .map((e) => {
      const avgAmount = e.totalAmount / Math.max(1, e.count);
      return {
        ...e,
        avgAmount: round2(avgAmount),
        totalAmount: round2(e.totalAmount),
        annualizedImpact: round2(e.totalAmount * 6), // 60 days -> 360 days approx
      };
    })
    .filter((e) => e.count >= 2 && (e.avgAmount <= leakCeiling || e.smallCount >= 2))
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 6);

  const totalLeaked = round2(leakCandidates.reduce((s, l) => s + l.totalAmount, 0));
  const leaks = leakCandidates.map((l) => ({
    name: l.name,
    categoryName: l.categoryName,
    categoryColor: l.categoryColor,
    count: l.count,
    avgAmount: l.avgAmount,
    totalAmount: l.totalAmount,
    annualizedImpact: l.annualizedImpact,
    sharePct: totalLeaked > 0 ? Math.round((l.totalAmount / totalLeaked) * 100) : 0,
  }));

  // 3. Unusual Spending Alerts
  const unusualAlerts = [];
  const debits90 = recentRows.filter((r) => r.type === 'debit');

  if (debits90.length > 0) {
    const byDay = new Map();
    const todayKey = new Date().toISOString().slice(0, 10);
    for (const r of debits90) {
      const dayKey = new Date(r.transaction_date).toISOString().slice(0, 10);
      byDay.set(dayKey, (byDay.get(dayKey) || 0) + Number(r.amount || 0));
    }

    const todaySpend = byDay.get(todayKey) || 0;
    const pastDays = Array.from(byDay.entries()).filter(([k]) => k !== todayKey);
    const avgDailySpend =
      pastDays.length > 0
        ? pastDays.reduce((s, [, v]) => s + v, 0) / pastDays.length
        : 0;

    if (todaySpend > 0 && avgDailySpend > 0 && todaySpend >= avgDailySpend * 1.4) {
      const ratio = Math.round((todaySpend / avgDailySpend) * 10) / 10;
      unusualAlerts.push({
        id: 'daily_spike',
        severity: ratio >= 2.2 ? 'high' : 'medium',
        title: "Today's Spend Spike",
        message: `Today's outflow is ${ratio}x your active daily average.`,
        ratioLabel: `${ratio}x avg`,
        amount: round2(todaySpend),
      });
    }

    if (debits90.length >= 3) {
      const avgTx =
        debits90.reduce((s, r) => s + Number(r.amount || 0), 0) / debits90.length;
      const latestLarge = debits90
        .slice(0, 15)
        .find((r) => Number(r.amount || 0) >= avgTx * 1.9);
      if (latestLarge) {
        const amt = Number(latestLarge.amount || 0);
        const ratio = Math.round((amt / Math.max(1, avgTx)) * 10) / 10;
        unusualAlerts.push({
          id: `outlier_${latestLarge.id}`,
          severity: ratio >= 3 ? 'high' : 'medium',
          title: 'Unusual Large Debit',
          message: `${latestLarge.counterparty || latestLarge.bank_name} (${latestLarge.category_name}) is ${ratio}x your typical spend.`,
          ratioLabel: `${ratio}x tx avg`,
          amount: round2(amt),
        });
      }
    }
  }

  // Category surge (this month vs previous month)
  const { rows: surgeRows } = await query(
    `WITH cur AS (
       SELECT COALESCE(c.name, 'Others') AS name, SUM(t.amount) AS total
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.type = 'debit'
         AND DATE_TRUNC('month', t.transaction_date) = DATE_TRUNC('month', $2::date)
       GROUP BY COALESCE(c.name, 'Others')
     ),
     prev AS (
       SELECT COALESCE(c.name, 'Others') AS name, SUM(t.amount) AS total
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.type = 'debit'
         AND DATE_TRUNC('month', t.transaction_date) = DATE_TRUNC('month', $2::date - INTERVAL '1 month')
       GROUP BY COALESCE(c.name, 'Others')
     )
     SELECT cur.name, cur.total AS cur_total, prev.total AS prev_total
     FROM cur
     JOIN prev ON cur.name = prev.name
     WHERE prev.total > 0 AND cur.total >= prev.total * 1.45
     ORDER BY (cur.total / prev.total) DESC
     LIMIT 2`,
    [userId, monthStart]
  );

  for (const s of surgeRows) {
    const ratio = Math.round((Number(s.cur_total) / Number(s.prev_total)) * 10) / 10;
    unusualAlerts.push({
      id: `cat_surge_${s.name}`,
      severity: ratio >= 2 ? 'high' : 'medium',
      title: `${s.name} Category Surge`,
      message: `${s.name} spending is ${ratio}x higher than last month.`,
      ratioLabel: `${ratio}x MoM`,
      amount: round2(s.cur_total),
    });
  }

  // 4. Personal Finance Wrapped (Monthly Summary)
  const { rows: monthRows } = await query(
    `SELECT t.id, t.type, t.amount, t.counterparty, t.bank_name, t.source,
            t.transaction_date,
            COALESCE(c.name, 'Others') AS category_name,
            COALESCE(c.color, '#64748b') AS category_color
     FROM transactions t
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = $1
       AND DATE_TRUNC('month', t.transaction_date) = DATE_TRUNC('month', $2::date)
     ORDER BY t.transaction_date DESC, t.id DESC`,
    [userId, monthStart]
  );

  let mIncome = 0;
  let mExpense = 0;
  let autoCount = 0;
  const catTotals = new Map();
  const merchantTotals = new Map();
  const weekdayTotals = new Map();
  let biggestSpend = null;

  for (const r of monthRows) {
    const amt = Number(r.amount || 0);
    if (r.source === 'notification') autoCount += 1;
    if (r.type === 'credit') {
      mIncome += amt;
    } else {
      mExpense += amt;
      if (!biggestSpend || amt > biggestSpend.amount) {
        biggestSpend = {
          counterparty: r.counterparty || r.bank_name || 'Expense',
          amount: round2(amt),
          categoryName: r.category_name,
          date: r.transaction_date,
        };
      }

      if (!catTotals.has(r.category_name)) {
        catTotals.set(r.category_name, {
          name: r.category_name,
          color: r.category_color,
          amount: 0,
          count: 0,
        });
      }
      const cEntry = catTotals.get(r.category_name);
      cEntry.amount += amt;
      cEntry.count += 1;

      const mLabel = (r.counterparty || '').trim() || r.bank_name || 'Merchant';
      if (!merchantTotals.has(mLabel)) {
        merchantTotals.set(mLabel, { name: mLabel, amount: 0, count: 0 });
      }
      const mEntry = merchantTotals.get(mLabel);
      mEntry.amount += amt;
      mEntry.count += 1;

      const dayName = new Date(r.transaction_date).toLocaleDateString('en-US', {
        weekday: 'long',
      });
      if (!weekdayTotals.has(dayName)) {
        weekdayTotals.set(dayName, { day: dayName, amount: 0, count: 0 });
      }
      const wEntry = weekdayTotals.get(dayName);
      wEntry.amount += amt;
      wEntry.count += 1;
    }
  }

  const topCategories = Array.from(catTotals.values())
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 4)
    .map((c) => ({
      name: c.name,
      color: c.color,
      amount: round2(c.amount),
      count: c.count,
      percentage: mExpense > 0 ? Math.round((c.amount / mExpense) * 100) : 0,
    }));

  const topMerchant = Array.from(merchantTotals.values())
    .sort((a, b) => b.amount - a.amount)[0] || null;
  const peakDayOfWeek = Array.from(weekdayTotals.values())
    .sort((a, b) => b.amount - a.amount)[0] || null;

  const netSavings = round2(mIncome - mExpense);
  const savingsRate = mIncome > 0 ? Math.round(((mIncome - mExpense) / mIncome) * 100) : 0;
  const autoTrackedPct = monthRows.length
    ? Math.round((autoCount / monthRows.length) * 100)
    : 0;
  const avgTransactionAmount = monthRows.length
    ? round2((mIncome + mExpense) / monthRows.length)
    : 0;

  const monthLabel = new Date(`${monthStart}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const persona = buildPersona({
    totalIncome: mIncome,
    totalExpense: mExpense,
    savingsRate,
    autoTrackedPct,
    leakCount: leaks.length,
    txCount: monthRows.length,
  });

  return {
    moneyLeaks: {
      totalLeaked,
      annualizedDrain: round2(totalLeaked * 6),
      leaks,
    },
    unusualAlerts,
    wrapped: {
      month,
      monthLabel,
      totalIncome: round2(mIncome),
      totalExpense: round2(mExpense),
      netSavings,
      savingsRate,
      transactionCount: monthRows.length,
      autoTrackedPct,
      topCategory: topCategories[0] || null,
      topMerchant: topMerchant
        ? { ...topMerchant, amount: round2(topMerchant.amount) }
        : null,
      biggestSpend,
      peakDayOfWeek: peakDayOfWeek
        ? { ...peakDayOfWeek, amount: round2(peakDayOfWeek.amount) }
        : null,
      avgTransactionAmount,
      moneyLeakMonthly: round2(totalLeaked / 2),
      topCategories,
      persona,
    },
  };
}

module.exports = { computeUserInsights };
