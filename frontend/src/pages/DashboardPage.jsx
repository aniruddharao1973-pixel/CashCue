import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { bankApi, categoryApi, dashboardApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import TransactionModal from '../components/TransactionModal';
import NotificationSimulatorModal from '../components/NotificationSimulatorModal';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const currency = user?.currency || 'INR';

  const [summary, setSummary] = useState(null);
  const [banks, setBanks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [simModalOpen, setSimModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumData, bankData, catData] = await Promise.all([
        dashboardApi.summary(),
        bankApi.list(),
        categoryApi.list(),
      ]);
      setSummary(sumData);
      setBanks(bankData.banks || []);
      setCategories(catData.categories || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const kpis = summary
    ? [
        { label: 'Total Income', value: summary.totalIncome, cls: 'text-credit', icon: TrendingUp },
        { label: 'Total Expenses', value: summary.totalExpenses, cls: 'text-debit', icon: TrendingDown },
        { label: "Today's Income", value: summary.todayIncome, cls: 'text-credit', icon: TrendingUp },
        { label: "Today's Expenses", value: summary.todayExpenses, cls: 'text-debit', icon: TrendingDown },
        { label: 'Monthly Income', value: summary.monthlyIncome, cls: 'text-credit', icon: TrendingUp },
        { label: 'Monthly Expenses', value: summary.monthlyExpenses, cls: 'text-debit', icon: TrendingDown },
      ]
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Overview of your income, expenses, and tracked notifications</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setSimModalOpen(true)}>
            <Bell size={16} />
            <span>Simulate Bank Notification</span>
          </button>
          <button className="btn btn-primary" onClick={() => setTxModalOpen(true)}>
            <Plus size={16} />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading && !summary ? (
        <div className="card">Loading dashboard...</div>
      ) : (
        <>
          <div className="kpi-grid">
            {kpis.map((item) => {
              const Icon = item.icon;
              return (
                <div className="card" key={item.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="kpi-label">{item.label}</span>
                    <Icon size={17} className={item.cls} />
                  </div>
                  <div className={`kpi-value ${item.cls}`}>
                    {formatCurrency(item.value, currency)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid-2" style={{ marginBottom: 20 }}>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>Income vs Expense (Last 6 Months)</h3>
              </div>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer>
                  <BarChart data={summary?.monthlyChart || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} />
                    <YAxis stroke="var(--text-muted)" fontSize={12} />
                    <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                    <Legend />
                    <Bar dataKey="income" name="Income" fill="#16a34a" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expense" name="Expense" fill="#dc2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Recent Transactions</h3>
                <button className="btn btn-sm" onClick={() => navigate('/transactions')}>
                  View All
                </button>
              </div>
              {(summary?.recentTransactions || []).length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>
                  No transactions yet. Add one manually or simulate a bank notification.
                </p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Party / Bank</th>
                        <th>Category</th>
                        <th>Date</th>
                        <th style={{ textAlign: 'right' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.recentTransactions.map((tx) => (
                        <tr
                          key={tx.id}
                          className="clickable"
                          onClick={() => navigate(`/transactions/${tx.id}`)}
                        >
                          <td>
                            <div style={{ fontWeight: 600 }}>{tx.counterparty || tx.bankName}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              {tx.bankName} {tx.accountNumberMasked}
                            </div>
                          </td>
                          <td>
                            <span
                              className="badge"
                              style={{
                                background: `${tx.categoryColor}20`,
                                color: tx.categoryColor,
                              }}
                            >
                              {tx.categoryName}
                            </span>
                          </td>
                          <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {formatDateTime(tx.transactionDate)}
                          </td>
                          <td
                            style={{ textAlign: 'right', fontWeight: 700 }}
                            className={tx.type === 'credit' ? 'text-credit' : 'text-debit'}
                          >
                            {tx.type === 'credit' ? '+' : '-'}
                            {formatCurrency(tx.amount, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSaved={loadData}
        banks={banks}
        categories={categories}
      />

      <NotificationSimulatorModal
        open={simModalOpen}
        onClose={() => setSimModalOpen(false)}
        onIngested={loadData}
      />
    </div>
  );
}
