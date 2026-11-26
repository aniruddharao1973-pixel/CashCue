import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import {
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
import { TableSkeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';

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
          <h1 className="page-title">Reports &amp; Exports</h1>
          <p className="page-subtitle">Daily, monthly, and category-wise financial analytics</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={handleExportCsv}>
            <Download size={16} />
            <span>Export CSV</span>
          </button>
          <button className="btn btn-primary" onClick={handleExportExcel}>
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
          <button className={`tab-btn ${activeTab === 'daily' ? 'active' : ''}`} onClick={() => setActiveTab('daily')}>
            Daily Report
          </button>
          <button className={`tab-btn ${activeTab === 'monthly' ? 'active' : ''}`} onClick={() => setActiveTab('monthly')}>
            Monthly Report
          </button>
          <button className={`tab-btn ${activeTab === 'category' ? 'active' : ''}`} onClick={() => setActiveTab('category')}>
            Category-wise Expense
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {activeTab === 'daily' && (
            <input type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} />
          )}
          {activeTab === 'monthly' && (
            <input
              type="number"
              className="input mono"
              style={{ width: 110 }}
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
        <div className="card animate-in">
          <div style={{ display: 'flex', gap: 28, marginBottom: 18, flexWrap: 'wrap' }}>
            <div>
              <div className="kpi-label">Daily Income ({dailyData.month})</div>
              <div className="kpi-value text-credit">{formatCurrency(dailyData.totalIncome, currency)}</div>
            </div>
            <div>
              <div className="kpi-label">Daily Expense ({dailyData.month})</div>
              <div className="kpi-value text-debit">{formatCurrency(dailyData.totalExpense, currency)}</div>
            </div>
          </div>

          <div style={{ width: '100%', height: 310, marginBottom: 18 }}>
            <ResponsiveContainer>
              <BarChart data={dailyData.days}>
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
                <Bar dataKey="income" name="Daily Income" fill="#10b981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="expense" name="Daily Expense" fill="#fb7185" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="table-wrap">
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
      )}

      {!loading && activeTab === 'monthly' && monthlyData && (
        <div className="card animate-in">
          <div style={{ display: 'flex', gap: 28, marginBottom: 18, flexWrap: 'wrap' }}>
            <div>
              <div className="kpi-label">Annual Income ({monthlyData.year})</div>
              <div className="kpi-value text-credit">{formatCurrency(monthlyData.totalIncome, currency)}</div>
            </div>
            <div>
              <div className="kpi-label">Annual Expense ({monthlyData.year})</div>
              <div className="kpi-value text-debit">{formatCurrency(monthlyData.totalExpense, currency)}</div>
            </div>
          </div>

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

          <div className="table-wrap">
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
                      <strong>{m.label}</strong> <span className="mono" style={{ color: 'var(--text-muted)' }}>({m.month})</span>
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
      )}

      {!loading && activeTab === 'category' && categoryData && (
        <div className="grid-2 animate-in">
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Expense Distribution</h3>
            {categoryData.categories.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No expense data"
                subtitle="Try expanding the date range or recording debit transactions."
              />
            ) : (
              <div style={{ width: '100%', height: 310 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={categoryData.categories}
                      dataKey="totalAmount"
                      nameKey="categoryName"
                      innerRadius={66}
                      outerRadius={112}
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
              Category Breakdown ({formatCurrency(categoryData.grandTotal, currency)})
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
