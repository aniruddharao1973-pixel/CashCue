import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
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
import { downloadBlob, formatCurrency } from '../utils/format';

export default function ReportsPage() {
  const { user } = useAuth();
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
    } catch {
      setError('Failed to export CSV');
    }
  };

  const handleExportExcel = async () => {
    try {
      const blob = await reportApi.exportExcel({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      downloadBlob(blob, 'cashcue-transactions.xlsx');
    } catch {
      setError('Failed to export Excel');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports &amp; Exports</h1>
          <p className="page-subtitle">Daily, monthly, and category-wise income and expense reports</p>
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

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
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
              className="input"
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

      {loading && <div className="card">Loading report data...</div>}

      {!loading && activeTab === 'daily' && dailyData && (
        <div className="card">
          <div style={{ display: 'flex', gap: 24, marginBottom: 16, flexWrap: 'wrap' }}>
            <div>
              <div className="kpi-label">Daily Report Income ({dailyData.month})</div>
              <div className="kpi-value text-credit">{formatCurrency(dailyData.totalIncome, currency)}</div>
            </div>
            <div>
              <div className="kpi-label">Daily Report Expense ({dailyData.month})</div>
              <div className="kpi-value text-debit">{formatCurrency(dailyData.totalExpense, currency)}</div>
            </div>
          </div>

          <div style={{ width: '100%', height: 300, marginBottom: 18 }}>
            <ResponsiveContainer>
              <BarChart data={dailyData.days}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="dayOfMonth" stroke="var(--text-muted)" fontSize={12} />
                <YAxis stroke="var(--text-muted)" fontSize={12} />
                <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                <Legend />
                <Bar dataKey="income" name="Daily Income" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Daily Expense" fill="#dc2626" radius={[4, 4, 0, 0]} />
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
                      <td>{d.date}</td>
                      <td style={{ textAlign: 'right' }} className="text-credit">
                        {formatCurrency(d.income, currency)}
                      </td>
                      <td style={{ textAlign: 'right' }} className="text-debit">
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
        <div className="card">
          <div style={{ display: 'flex', gap: 24, marginBottom: 16, flexWrap: 'wrap' }}>
            <div>
              <div className="kpi-label">Annual Income ({monthlyData.year})</div>
              <div className="kpi-value text-credit">{formatCurrency(monthlyData.totalIncome, currency)}</div>
            </div>
            <div>
              <div className="kpi-label">Annual Expense ({monthlyData.year})</div>
              <div className="kpi-value text-debit">{formatCurrency(monthlyData.totalExpense, currency)}</div>
            </div>
          </div>

          <div style={{ width: '100%', height: 300, marginBottom: 18 }}>
            <ResponsiveContainer>
              <BarChart data={monthlyData.months}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} />
                <YAxis stroke="var(--text-muted)" fontSize={12} />
                <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                <Legend />
                <Bar dataKey="income" name="Monthly Income" fill="#16a34a" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="Monthly Expense" fill="#dc2626" radius={[6, 6, 0, 0]} />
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
                    <td>{m.label} ({m.month})</td>
                    <td style={{ textAlign: 'right' }} className="text-credit">
                      {formatCurrency(m.income, currency)}
                    </td>
                    <td style={{ textAlign: 'right' }} className="text-debit">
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
        <div className="grid-2">
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Expense Distribution</h3>
            {categoryData.categories.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No expense data for the selected range.</p>
            ) : (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={categoryData.categories}
                      dataKey="totalAmount"
                      nameKey="categoryName"
                      innerRadius={62}
                      outerRadius={108}
                      paddingAngle={2}
                    >
                      {categoryData.categories.map((entry) => (
                        <Cell key={entry.categoryId} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>
              Category-wise Breakdown ({formatCurrency(categoryData.grandTotal, currency)})
            </h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Txns</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th style={{ textAlign: 'right' }}>Share</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryData.categories.map((c) => (
                    <tr key={c.categoryId}>
                      <td>
                        <span
                          className="badge"
                          style={{ background: `${c.color}20`, color: c.color }}
                        >
                          {c.categoryName}
                        </span>
                      </td>
                      <td>{c.transactionCount}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatCurrency(c.totalAmount, currency)}
                      </td>
                      <td style={{ textAlign: 'right' }}>{c.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
