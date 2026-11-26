import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Calendar,
  ChevronRight,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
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
import AvatarBadge from '../components/AvatarBadge';
import EmptyState from '../components/EmptyState';
import { KpiSkeletonGrid } from '../components/Skeleton';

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

  const netBalance = summary?.netBalance ?? (summary ? summary.totalIncome - summary.totalExpenses : 0);
  const savingsRate =
    summary && summary.totalIncome > 0
      ? Math.round(((summary.totalIncome - summary.totalExpenses) / summary.totalIncome) * 100)
      : null;

  const kpis = summary
    ? [
        {
          label: 'Total Income',
          value: summary.totalIncome,
          cls: 'text-credit',
          bg: 'var(--credit-soft)',
          icon: ArrowDownLeft,
        },
        {
          label: 'Total Expenses',
          value: summary.totalExpenses,
          cls: 'text-debit',
          bg: 'var(--debit-soft)',
          icon: ArrowUpRight,
        },
        {
          label: "Today's Income",
          value: summary.todayIncome,
          cls: 'text-credit',
          bg: 'var(--credit-soft)',
          icon: TrendingUp,
        },
        {
          label: "Today's Expenses",
          value: summary.todayExpenses,
          cls: 'text-debit',
          bg: 'var(--debit-soft)',
          icon: TrendingDown,
        },
        {
          label: 'Monthly Income',
          value: summary.monthlyIncome,
          cls: 'text-credit',
          bg: 'var(--credit-soft)',
          icon: Calendar,
        },
        {
          label: 'Monthly Expenses',
          value: summary.monthlyExpenses,
          cls: 'text-debit',
          bg: 'var(--debit-soft)',
          icon: Calendar,
        },
      ]
    : [];

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">Financial Overview</h1>
          <p className="page-subtitle">
            Automated payment tracking &amp; live bank notification ledger
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setSimModalOpen(true)}>
            <Bell size={16} />
            <span>Simulate Notification</span>
          </button>
          <button className="btn btn-primary" onClick={() => setTxModalOpen(true)}>
            <Plus size={16} />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading && !summary ? (
        <KpiSkeletonGrid />
      ) : (
        <>
          <div className="hero-card animate-in">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                gap: 16,
              }}
            >
              <div>
                <div style={{ fontSize: '0.82rem', opacity: 0.78, fontWeight: 600 }}>
                  NET TRACKED BALANCE
                </div>
                <div
                  className="tabular"
                  style={{ fontSize: '2.25rem', fontWeight: 800, letterSpacing: '-0.03em', marginTop: 4 }}
                >
                  {formatCurrency(netBalance, currency)}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                {savingsRate !== null && (
                  <span
                    className="badge"
                    style={{
                      background: 'rgba(16, 185, 129, 0.2)',
                      color: '#6ee7b7',
                      padding: '6px 12px',
                    }}
                  >
                    Savings Rate: {savingsRate}%
                  </span>
                )}
                <span
                  className="badge"
                  style={{
                    background: 'rgba(255, 255, 255, 0.12)',
                    color: '#e2e8f0',
                    padding: '6px 12px',
                  }}
                >
                  {banks.length} Linked Bank{banks.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            <div className="hero-metrics">
              <div className="hero-chip">
                <div style={{ fontSize: '0.74rem', opacity: 0.72 }}>Monthly Inflow</div>
                <div className="tabular" style={{ fontWeight: 700, fontSize: '1.05rem', color: '#6ee7b7' }}>
                  +{formatCurrency(summary?.monthlyIncome || 0, currency)}
                </div>
              </div>
              <div className="hero-chip">
                <div style={{ fontSize: '0.74rem', opacity: 0.72 }}>Monthly Outflow</div>
                <div className="tabular" style={{ fontWeight: 700, fontSize: '1.05rem', color: '#fda4af' }}>
                  -{formatCurrency(summary?.monthlyExpenses || 0, currency)}
                </div>
              </div>
            </div>
          </div>

          <div className="kpi-grid">
            {kpis.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  className={`card card-interactive animate-in stagger-${idx + 1}`}
                  key={item.label}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="kpi-label">{item.label}</span>
                    <div className={`kpi-icon-box ${item.cls}`} style={{ background: item.bg }}>
                      <Icon size={18} />
                    </div>
                  </div>
                  <div className={`kpi-value ${item.cls}`}>
                    {formatCurrency(item.value, currency)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid-2" style={{ marginBottom: 20 }}>
            <div className="card animate-in">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h3 style={{ margin: 0 }}>Income vs Expense</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Last 6 months cashflow trend
                  </div>
                </div>
              </div>
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={summary?.monthlyChart || []} barGap={6}>
                    <defs>
                      <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#059669" stopOpacity={0.75} />
                      </linearGradient>
                      <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fb7185" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#e11d48" stopOpacity={0.75} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                    <YAxis stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: 12,
                        boxShadow: 'var(--shadow)',
                      }}
                      formatter={(val) => formatCurrency(val, currency)}
                    />
                    <Legend />
                    <Bar dataKey="income" name="Income" fill="url(#incomeGrad)" radius={[7, 7, 0, 0]} />
                    <Bar dataKey="expense" name="Expense" fill="url(#expenseGrad)" radius={[7, 7, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card animate-in">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <h3 style={{ margin: 0 }}>Recent Transactions</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Latest synced &amp; manual activity
                  </div>
                </div>
                <button className="btn btn-sm" onClick={() => navigate('/transactions')}>
                  <span>View All</span>
                  <ChevronRight size={14} />
                </button>
              </div>
              {(summary?.recentTransactions || []).length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="No transactions yet"
                  subtitle="Add a manual entry or simulate a bank notification to see activity here."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {summary.recentTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      onClick={() => navigate(`/transactions/${tx.id}`)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '10px 10px',
                        borderRadius: 12,
                        cursor: 'pointer',
                        transition: 'background 0.14s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-alt)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <AvatarBadge name={tx.counterparty || tx.bankName} type={tx.type} />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 700,
                              fontSize: '0.92rem',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {tx.counterparty || tx.bankName}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {tx.bankName} {tx.accountNumberMasked} • {formatDateTime(tx.transactionDate)}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div
                          className={`tabular ${tx.type === 'credit' ? 'text-credit' : 'text-debit'}`}
                          style={{ fontWeight: 800, fontSize: '0.94rem' }}
                        >
                          {tx.type === 'credit' ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </div>
                        <span
                          className="badge"
                          style={{
                            background: `${tx.categoryColor}20`,
                            color: tx.categoryColor,
                            fontSize: '0.7rem',
                            padding: '2px 8px',
                          }}
                        >
                          {tx.categoryName}
                        </span>
                      </div>
                    </div>
                  ))}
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
