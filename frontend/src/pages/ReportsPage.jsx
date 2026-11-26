import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { reportApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { downloadBlob, formatCurrency } from '../utils/format';
import EmptyState from '../components/EmptyState';
import { TableSkeleton } from '../components/Skeleton';

export default function ReportsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const currency = user?.currency || 'INR';

  const now = new Date();
  const [activeTab, setActiveTab] = useState('daily');
  const [month, setMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );
  const [year, setYear] = useState(String(now.getFullYear()));
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [dailyData, setDailyData] = useState(null);
  const [monthlyData, setMonthlyData] = useState(null);
  const [categoryData, setCategoryData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dailyRes, monthlyRes, catRes] = await Promise.all([
        reportApi.daily(month),
        reportApi.monthly(year),
        reportApi.categories({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          type: 'debit',
        }),
      ]);
      setDailyData(dailyRes);
      setMonthlyData(monthlyRes);
      setCategoryData(catRes);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [month, year, startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExportCsv = async () => {
    try {
      const blob = await reportApi.exportCsv({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      downloadBlob(blob, 'cashcue-transactions.csv');
      toast.success('Exported CSV report');
    } catch {
      toast.error('Failed to export CSV');
    }
  };

  const handleExportExcel = async () => {
    try {
      const blob = await reportApi.exportExcel({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      downloadBlob(blob, 'cashcue-transactions.xlsx');
      toast.success('Exported Excel (.xlsx) report');
    } catch {
      toast.error('Failed to export Excel');
    }
  };

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">Analytics &amp; Exports</h1>
          <p className="page-subtitle">
            Daily flow, annual trends, category share &amp; spreadsheet exports
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={handleExportCsv}>
            <Download size={16} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={handleExportExcel}>
            <FileSpreadsheet size={16} />
            <span>Export Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'daily' ? 'active' : ''}`}
            onClick={() => setActiveTab('daily')}
          >
            Daily Cashflow
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'monthly' ? 'active' : ''}`}
            onClick={() => setActiveTab('monthly')}
          >
            Monthly Annual
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'category' ? 'active' : ''}`}
            onClick={() => setActiveTab('category')}
          >
            Category Breakdown
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {activeTab === 'daily' && (
            <input type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} />
          )}
          {activeTab === 'monthly' && (
            <input
              type="number"
              className="input mono"
              style={{ width: 115 }}
              value={year}
              min="2020"
              max="2035"
              onChange={(e) => setYear(e.target.value)}
            />
          )}
          {activeTab === 'category' && (
            <>
              <input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <input type="date" className="input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </>
          )}
        </div>
      </div>

      {loading && (
        <div className="card">
          <TableSkeleton rows={5} />
        </div>
      )}

      {!loading && activeTab === 'daily' && dailyData && (
        <div className="animate-in">
          <div className="kpi-grid">
            <div className="card" style={{ padding: '16px 20px' }}>
              <div className="kpi-label">Month Income ({dailyData.month})</div>
              <div className="kpi-value text-credit">{formatCurrency(dailyData.totalIncome, currency)}</div>
            </div>
            <div className="card" style={{ padding: '16px 20px' }}>
              <div className="kpi-label">Month Expense ({dailyData.month})</div>
              <div className="kpi-value text-debit">{formatCurrency(dailyData.totalExpense, currency)}</div>
            </div>
            <div className="card" style={{ padding: '16px 20px' }}>
              <div className="kpi-label">Net Monthly Delta</div>
              <div
                className={`kpi-value ${
                  dailyData.totalIncome - dailyData.totalExpense >= 0 ? 'text-credit' : 'text-debit'
                }`}
              >
                {formatCurrency(dailyData.totalIncome - dailyData.totalExpense, currency)}
              </div>
            </div>
          </div>

          <div className="card">
            <div style={{ width: '100%', height: 310, marginBottom: 18 }}>
              <ResponsiveContainer>
                <AreaChart data={dailyData.days}>
                  <defs>
                    <linearGradient id="repInGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="repOutGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fb7185" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="#fb7185" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="dayOfMonth" stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: 12,
                    }}
                    formatter={(val) => formatCurrency(val, currency)}
                  />
                  <Legend />
                  <Area type="monotone" dataKey="income" name="Daily Income" stroke="#10b981" strokeWidth={2.4} fill="url(#repInGrad)" />
                  <Area type="monotone" dataKey="expense" name="Daily Expense" stroke="#fb7185" strokeWidth={2.4} fill="url(#repOutGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="table-wrap cc-scroll" style={{ maxHeight: 340 }}>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th style={{ textAlign: 'right' }}>Income</th>
                    <th style={{ textAlign: 'right' }}>Expense</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyData.days
                    .filter((d) => d.income > 0 || d.expense > 0)
                    .map((d) => (
                      <tr key={d.date}>
                        <td className="mono">{d.date}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }} className="text-credit tabular">
                          {formatCurrency(d.income, currency)}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }} className="text-debit tabular">
                          {formatCurrency(d.expense, currency)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {!loading && activeTab === 'monthly' && monthlyData && (
        <div className="animate-in">
          <div className="kpi-grid">
            <div className="card" style={{ padding: '16px 20px' }}>
              <div className="kpi-label">Annual Income ({monthlyData.year})</div>
              <div className="kpi-value text-credit">{formatCurrency(monthlyData.totalIncome, currency)}</div>
            </div>
            <div className="card" style={{ padding: '16px 20px' }}>
              <div className="kpi-label">Annual Expense ({monthlyData.year})</div>
              <div className="kpi-value text-debit">{formatCurrency(monthlyData.totalExpense, currency)}</div>
            </div>
            <div className="card" style={{ padding: '16px 20px' }}>
              <div className="kpi-label">Net Annual Delta</div>
              <div
                className={`kpi-value ${
                  monthlyData.totalIncome - monthlyData.totalExpense >= 0 ? 'text-credit' : 'text-debit'
                }`}
              >
                {formatCurrency(monthlyData.totalIncome - monthlyData.totalExpense, currency)}
              </div>
            </div>
          </div>

          <div className="card">
            <div style={{ width: '100%', height: 310, marginBottom: 18 }}>
              <ResponsiveContainer>
                <BarChart data={monthlyData.months}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: 12,
                    }}
                    formatter={(val) => formatCurrency(val, currency)}
                  />
                  <Legend />
                  <Bar dataKey="income" name="Monthly Income" fill="#10b981" radius={[7, 7, 0, 0]} />
                  <Bar dataKey="expense" name="Monthly Expense" fill="#fb7185" radius={[7, 7, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="table-wrap cc-scroll" style={{ maxHeight: 340 }}>
              <table>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th style={{ textAlign: 'right' }}>Income</th>
                    <th style={{ textAlign: 'right' }}>Expense</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyData.months.map((m) => (
                    <tr key={m.month}>
                      <td>
                        <strong>{m.label}</strong>{' '}
                        <span className="mono" style={{ color: 'var(--text-muted)' }}>({m.month})</span>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }} className="text-credit tabular">
                        {formatCurrency(m.income, currency)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }} className="text-debit tabular">
                        {formatCurrency(m.expense, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {!loading && activeTab === 'category' && categoryData && (
        <div className="grid-2 animate-in">
          <div className="card" style={{ position: 'relative' }}>
            <h3 style={{ marginTop: 0 }}>Expense Distribution</h3>
            {categoryData.categories.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No expense data"
                subtitle="Try expanding the date range or recording debit transactions."
              />
            ) : (
              <div style={{ width: '100%', height: 320, position: 'relative' }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={categoryData.categories}
                      dataKey="totalAmount"
                      nameKey="categoryName"
                      innerRadius={74}
                      outerRadius={114}
                      paddingAngle={3}
                    >
                      {categoryData.categories.map((entry) => (
                        <Cell key={entry.categoryId} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: 12,
                      }}
                      formatter={(val) => formatCurrency(val, currency)}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>
              Breakdown ({formatCurrency(categoryData.grandTotal, currency)})
            </h3>
            <div className="cc-scroll" style={{ maxHeight: 340, paddingRight: 6, display: 'flex', flexDirection: 'column', gap: 14 }}>
              {categoryData.categories.map((c) => (
                <div key={c.categoryId}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        className="badge"
                        style={{ background: `${c.color}20`, color: c.color }}
                      >
                        {c.categoryName}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {c.transactionCount} txn{c.transactionCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="tabular" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      {formatCurrency(c.totalAmount, currency)} ({c.percentage}%)
                    </div>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${c.percentage}%`, background: c.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
