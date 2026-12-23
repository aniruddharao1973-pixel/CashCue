import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Download,
  Droplets,
  FileSpreadsheet,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { reportApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveSync } from '../context/LiveSyncContext';
import { useToast } from '../context/ToastContext';
import { downloadBlob, formatCurrency } from '../utils/format';
import CashflowChart from '../components/CashflowChart';
import EmptyState from '../components/EmptyState';
import FinanceWrappedModal from '../components/FinanceWrappedModal';
import { TableSkeleton } from '../components/Skeleton';

export default function ReportsPage() {
  const { user } = useAuth();
  const { syncTick } = useLiveSync();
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
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [wrappedOpen, setWrappedOpen] = useState(false);

  const loadReports = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [dailyRes, monthlyRes, catRes, insRes] = await Promise.all([
        reportApi.daily(month),
        reportApi.monthly(year),
        reportApi.categories({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          type: 'debit',
        }),
        reportApi.insights(month),
      ]);
      setDailyData(dailyRes);
      setMonthlyData(monthlyRes);
      setCategoryData(catRes);
      setInsights(insRes);
    } catch (err) {
      if (!silent) setError(err.response?.data?.error || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [month, year, startDate, endDate]);

  useEffect(() => {
    loadReports(false);
  }, [loadReports]);

  useEffect(() => {
    if (syncTick > 0) loadReports(true);
  }, [syncTick, loadReports]);

  const handleExportPdf = async () => {
    try {
      const blob = await reportApi.exportPdf({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      downloadBlob(blob, 'cashcue-statement.pdf');
      toast.success('Exported PDF statement');
    } catch {
      toast.error('Failed to export PDF');
    }
  };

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
          <h1 className="page-title">Analytics, Exports &amp; Smart Insights</h1>
          <p className="page-subtitle">
            Cashflow trends, money leak detection, unusual alerts, Monthly Wrapped &amp; PDF/Excel/CSV exports
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {insights?.wrapped && (
            <button type="button" className="btn btn-wrapped" onClick={() => setWrappedOpen(true)}>
              <Sparkles size={15} />
              <span>Monthly Wrapped</span>
            </button>
          )}
          <button type="button" className="btn" onClick={handleExportPdf}>
            <FileText size={16} />
            <span>Export PDF</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={handleExportExcel}>
            <FileSpreadsheet size={16} />
            <span>Export Excel</span>
          </button>
          <button type="button" className="btn" onClick={handleExportCsv}>
            <Download size={16} />
            <span>Export CSV</span>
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
          <button
            type="button"
            className={`tab-btn ${activeTab === 'insights' ? 'active' : ''}`}
            onClick={() => setActiveTab('insights')}
          >
            <Sparkles size={14} />
            <span>Smart Insights</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {(activeTab === 'daily' || activeTab === 'insights') && (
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

      {loading && !dailyData && (
        <div className="card">
          <TableSkeleton rows={5} />
        </div>
      )}

      {activeTab === 'daily' && dailyData && (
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
            <CashflowChart
              data={dailyData.days}
              xKey="dayOfMonth"
              currency={currency}
              title={`Daily Flow — ${dailyData.month}`}
              subtitle="Hover any day to see exact inflow, outflow & net delta"
              height={310}
            />

            <div className="table-wrap cc-scroll" style={{ maxHeight: 340, marginTop: 18 }}>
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

      {activeTab === 'monthly' && monthlyData && (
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
            <CashflowChart
              data={monthlyData.months}
              xKey="label"
              currency={currency}
              title={`Annual Trend — ${monthlyData.year}`}
              subtitle="Switch between Area, Bar & Net Flow curves"
              height={310}
              defaultMode="bar"
            />

            <div className="table-wrap cc-scroll" style={{ maxHeight: 340, marginTop: 18 }}>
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

      {activeTab === 'category' && categoryData && (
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
                      <span className="badge" style={{ background: `${c.color}20`, color: c.color }}>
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

      {activeTab === 'insights' && insights && (
        <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="master-balance-card" style={{ padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <span
                  className="badge"
                  style={{ background: 'rgba(16,185,129,0.2)', color: '#6ee7b7', marginBottom: 10 }}
                >
                  <Sparkles size={13} />
                  <span>PERSONAL FINANCE WRAPPED</span>
                </span>
                <h2 style={{ margin: '6px 0 4px', fontSize: '1.55rem' }}>
                  {insights.wrapped.persona?.emoji} {insights.wrapped.monthLabel}: {insights.wrapped.persona?.title}
                </h2>
                <p style={{ margin: 0, opacity: 0.78, fontSize: '0.9rem' }}>
                  {insights.wrapped.persona?.tagline}
                </p>
              </div>
              <button type="button" className="btn btn-wrapped" onClick={() => setWrappedOpen(true)}>
                <Sparkles size={15} />
                <span>Play Interactive Story</span>
              </button>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="kpi-icon-box" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                    <Droplets size={18} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0 }}>Money Leak Detector</h3>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Small, frequent debits compounding over 60 days
                    </div>
                  </div>
                </div>
                <span className="badge badge-debit tabular">
                  {formatCurrency(insights.moneyLeaks.annualizedDrain, currency)}/yr
                </span>
              </div>

              {insights.moneyLeaks.leaks.length === 0 ? (
                <EmptyState
                  icon={Droplets}
                  title="No money leaks spotted"
                  subtitle="No frequent small recurring debits detected in the last 60 days."
                />
              ) : (
                <div className="cc-scroll" style={{ maxHeight: 320, paddingRight: 6, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {insights.moneyLeaks.leaks.map((leak) => (
                    <div
                      key={leak.name}
                      style={{
                        padding: 13,
                        borderRadius: 14,
                        background: 'var(--surface-alt)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{leak.name}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            {leak.count} taps • avg {formatCurrency(leak.avgAmount, currency)} each
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="tabular text-debit" style={{ fontWeight: 800 }}>
                            {formatCurrency(leak.totalAmount, currency)}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--warning)', fontWeight: 700 }}>
                            ~{formatCurrency(leak.annualizedImpact, currency)}/yr
                          </div>
                        </div>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${leak.sharePct}%`, background: leak.categoryColor || '#f59e0b' }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="kpi-icon-box" style={{ background: 'var(--debit-soft)', color: 'var(--debit)' }}>
                    <AlertTriangle size={18} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0 }}>Unusual Spending Alerts</h3>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Spikes compared to your baseline behavior
                    </div>
                  </div>
                </div>
                <span className="badge badge-neutral">
                  {insights.unusualAlerts.length} active
                </span>
              </div>

              {insights.unusualAlerts.length === 0 ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="Spending looks steady"
                  subtitle="No unusual daily spikes, outliers, or category surges detected right now."
                />
              ) : (
                <div className="cc-scroll" style={{ maxHeight: 320, paddingRight: 6, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {insights.unusualAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="alert-banner-unusual"
                      style={{ marginBottom: 0 }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <strong>{alert.title}</strong>
                          <span className="badge badge-debit">{alert.ratioLabel}</span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                          {alert.message}
                        </div>
                      </div>
                      <strong className="tabular text-debit">
                        {formatCurrency(alert.amount, currency)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <FinanceWrappedModal
        open={wrappedOpen}
        onClose={() => setWrappedOpen(false)}
        wrapped={insights?.wrapped}
        currency={currency}
      />
    </div>
  );
}
