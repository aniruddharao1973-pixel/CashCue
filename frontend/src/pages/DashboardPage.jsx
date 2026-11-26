import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  ChevronRight,
  Landmark,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import AnimatedNumber from '../components/AnimatedNumber';
import AvatarBadge from '../components/AvatarBadge';
import BankCardVisual from '../components/BankCardVisual';
import EmptyState from '../components/EmptyState';
import NotificationSimulatorModal from '../components/NotificationSimulatorModal';
import { KpiSkeletonGrid } from '../components/Skeleton';
import TransactionDrawer from '../components/TransactionDrawer';
import TransactionModal from '../components/TransactionModal';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const outlet = useOutletContext() || {};
  const currency = user?.currency || 'INR';

  const [summary, setSummary] = useState(null);
  const [banks, setBanks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [balancePeriod, setBalancePeriod] = useState('all'); // all | month | today
  const [chartMode, setChartMode] = useState('area'); // area | bar

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState(null);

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
  }, [loadData, outlet.refreshToken]);

  const activePeriodStats = useMemo(() => {
    if (!summary) return { income: 0, expense: 0, net: 0, label: 'All-Time Net Flow' };
    if (balancePeriod === 'today') {
      const inc = Number(summary.todayIncome || 0);
      const exp = Number(summary.todayExpenses || 0);
      return { income: inc, expense: exp, net: inc - exp, label: "Today's Net Cashflow" };
    }
    if (balancePeriod === 'month') {
      const inc = Number(summary.monthlyIncome || 0);
      const exp = Number(summary.monthlyExpenses || 0);
      return { income: inc, expense: exp, net: inc - exp, label: 'This Month Net Cashflow' };
    }
    const inc = Number(summary.totalIncome || 0);
    const exp = Number(summary.totalExpenses || 0);
    return {
      income: inc,
      expense: exp,
      net: summary.netBalance ?? inc - exp,
      label: 'Net Tracked Balance',
    };
  }, [summary, balancePeriod]);

  const flowTotal = Math.max(1, activePeriodStats.income + activePeriodStats.expense);
  const inPct = Math.round((activePeriodStats.income / flowTotal) * 100);
  const outPct = 100 - inPct;

  const savingsRate =
    activePeriodStats.income > 0
      ? Math.round(((activePeriodStats.income - activePeriodStats.expense) / activePeriodStats.income) * 100)
      : null;

  const topCategories = useMemo(() => {
    return [...categories]
      .filter((c) => Number(c.totalAmount || 0) > 0)
      .sort((a, b) => Number(b.totalAmount || 0) - Number(a.totalAmount || 0))
      .slice(0, 5);
  }, [categories]);

  const topCatMax = Math.max(1, ...topCategories.map((c) => Number(c.totalAmount || 0)));

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">
            Welcome back, {user?.fullName?.split(' ')[0] || 'Tracker'}
          </h1>
          <p className="page-subtitle">
            Real-time notification capture, cashflow pulse &amp; linked bank telemetry
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => setSimModalOpen(true)}>
            <BellRing size={16} style={{ color: 'var(--cyan)' }} />
            <span>Test Auto-Parser</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingTx(null);
              setTxModalOpen(true);
            }}
          >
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
          <div className="bento-top">
            <div className="master-balance-card animate-in">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                <span
                  className="badge"
                  style={{
                    background: 'rgba(16, 185, 129, 0.16)',
                    color: '#6ee7b7',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                  }}
                >
                  <span className="radar-dot" />
                  <span>{activePeriodStats.label.toUpperCase()}</span>
                </span>

                <div className="period-pills">
                  {[
                    { key: 'all', label: 'All-Time' },
                    { key: 'month', label: 'Month' },
                    { key: 'today', label: 'Today' },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      className={`period-pill ${balancePeriod === p.key ? 'active' : ''}`}
                      onClick={() => setBalancePeriod(p.key)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ position: 'relative', zIndex: 1 }}>
                <div
                  className="display-font"
                  style={{ fontSize: 'clamp(2rem, 4vw, 2.75rem)', fontWeight: 700, letterSpacing: '-0.03em' }}
                >
                  <AnimatedNumber value={activePeriodStats.net} currency={currency} />
                </div>

                <div style={{ display: 'flex', gap: 18, marginTop: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 9,
                        background: 'rgba(16, 185, 129, 0.2)',
                        color: '#34d399',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <ArrowDownLeft size={16} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Inflow</div>
                      <div className="tabular" style={{ fontWeight: 700, color: '#6ee7b7' }}>
                        +<AnimatedNumber value={activePeriodStats.income} currency={currency} />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 9,
                        background: 'rgba(251, 113, 133, 0.2)',
                        color: '#fb7185',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <ArrowUpRight size={16} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Outflow</div>
                      <div className="tabular" style={{ fontWeight: 700, color: '#fda4af' }}>
                        -<AnimatedNumber value={activePeriodStats.expense} currency={currency} />
                      </div>
                    </div>
                  </div>

                  {savingsRate !== null && (
                    <div style={{ marginLeft: 'auto', alignSelf: 'center' }}>
                      <span
                        className="badge"
                        style={{
                          background: 'rgba(255,255,255,0.1)',
                          color: savingsRate >= 0 ? '#6ee7b7' : '#fda4af',
                        }}
                      >
                        Savings Rate: {savingsRate}%
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ position: 'relative', zIndex: 1 }}>
                <div className="split-ratio-track">
                  <div className="split-ratio-in" style={{ width: `${inPct}%` }} />
                  <div className="split-ratio-out" style={{ width: `${outPct}%` }} />
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: 7,
                    fontSize: '0.74rem',
                    opacity: 0.75,
                  }}
                >
                  <span>Inflow Share {inPct}%</span>
                  <span>Outflow Share {outPct}%</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card animate-in stagger-1" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Landmark size={16} style={{ color: 'var(--primary)' }} />
                    <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>Linked Bank Wallets</span>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => navigate('/banks')}>
                    <span>Manage ({banks.length})</span>
                  </button>
                </div>

                {banks.length === 0 ? (
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '8px 0' }}>
                    No banks linked yet. Receive a bank notification or{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/banks')}
                      style={{
                        border: 'none',
                        background: 'none',
                        color: 'var(--primary)',
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      add one now
                    </button>
                    .
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: banks.length > 1 ? '1fr 1fr' : '1fr', gap: 10 }}>
                    {banks.slice(0, 2).map((bank) => (
                      <BankCardVisual
                        key={bank.id}
                        bank={bank}
                        compact
                        onClick={() => navigate(`/transactions?bankAccountId=${bank.id}`)}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="card animate-in stagger-2" style={{ padding: 18 }}>
                <div className="kpi-label" style={{ marginBottom: 10 }}>
                  Today&apos;s Pulse
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: 'var(--credit-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', fontWeight: 700, color: 'var(--credit)' }}>
                      <TrendingUp size={14} />
                      <span>Today In</span>
                    </div>
                    <div className="display-font tabular text-credit" style={{ fontSize: '1.22rem', fontWeight: 700, marginTop: 4 }}>
                      {formatCurrency(summary?.todayIncome || 0, currency)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: 'var(--debit-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', fontWeight: 700, color: 'var(--debit)' }}>
                      <TrendingDown size={14} />
                      <span>Today Out</span>
                    </div>
                    <div className="display-font tabular text-debit" style={{ fontSize: '1.22rem', fontWeight: 700, marginTop: 4 }}>
                      {formatCurrency(summary?.todayExpenses || 0, currency)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bento-mid">
            <div className="card animate-in stagger-2">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h3 style={{ margin: 0 }}>Cashflow Velocity</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Last 6 months inflow vs outflow trajectory
                  </div>
                </div>

                <div className="tabs">
                  <button
                    type="button"
                    className={`tab-btn ${chartMode === 'area' ? 'active' : ''}`}
                    onClick={() => setChartMode('area')}
                  >
                    Area
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${chartMode === 'bar' ? 'active' : ''}`}
                    onClick={() => setChartMode('bar')}
                  >
                    Bar
                  </button>
                </div>
              </div>

              <div style={{ width: '100%', height: 295 }}>
                <ResponsiveContainer>
                  {chartMode === 'area' ? (
                    <AreaChart data={summary?.monthlyChart || []}>
                      <defs>
                        <linearGradient id="areaInGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10b981" stopOpacity={0.36} />
                          <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="areaOutGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#fb7185" stopOpacity={0.32} />
                          <stop offset="100%" stopColor="#fb7185" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                      <YAxis stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--surface)',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 14,
                          boxShadow: 'var(--shadow)',
                        }}
                        formatter={(val) => formatCurrency(val, currency)}
                      />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="income"
                        name="Income"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fill="url(#areaInGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="expense"
                        name="Expense"
                        stroke="#fb7185"
                        strokeWidth={2.5}
                        fill="url(#areaOutGrad)"
                      />
                    </AreaChart>
                  ) : (
                    <BarChart data={summary?.monthlyChart || []} barGap={6}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                      <YAxis stroke="var(--text-muted)" fontSize={12} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--surface)',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 14,
                          boxShadow: 'var(--shadow)',
                        }}
                        formatter={(val) => formatCurrency(val, currency)}
                      />
                      <Legend />
                      <Bar dataKey="income" name="Income" fill="#10b981" radius={[7, 7, 0, 0]} />
                      <Bar dataKey="expense" name="Expense" fill="#fb7185" radius={[7, 7, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card animate-in stagger-3">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h3 style={{ margin: 0 }}>Top Spending Buckets</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Auto-classified merchants
                  </div>
                </div>
                <button type="button" className="btn btn-sm" onClick={() => navigate('/categories')}>
                  <span>All</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {topCategories.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem', padding: '18px 0' }}>
                  No category spending recorded yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {topCategories.map((cat) => {
                    const pct = Math.min(100, Math.round((Number(cat.totalAmount || 0) / topCatMax) * 100));
                    return (
                      <div key={cat.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span
                              style={{
                                width: 9,
                                height: 9,
                                borderRadius: '50%',
                                background: cat.color,
                              }}
                            />
                            <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>{cat.name}</span>
                            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              ({cat.transactionCount})
                            </span>
                          </div>
                          <span className="tabular" style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                            {formatCurrency(cat.totalAmount, currency)}
                          </span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${pct}%`, background: cat.color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="card animate-in stagger-4">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0 }}>Live Activity Feed</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Click any entry to inspect receipt or quick-recategorize
                </div>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => navigate('/transactions')}>
                <span>Open Full Ledger</span>
                <ChevronRight size={14} />
              </button>
            </div>

            {(summary?.recentTransactions || []).length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No transactions yet"
                subtitle="Make a UPI payment on your Android phone or simulate a bank notification here."
              />
            ) : (
              <div className="tx-feed-list">
                {summary.recentTransactions.map((tx) => {
                  const isCredit = tx.type === 'credit';
                  return (
                    <div
                      key={tx.id}
                      className="tx-row"
                      onClick={() => setSelectedTx(tx)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 13, minWidth: 0 }}>
                        <AvatarBadge
                          name={tx.counterparty || tx.bankName}
                          type={tx.type}
                          color={tx.categoryColor}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                              {tx.counterparty || tx.bankName}
                            </span>
                            {tx.source === 'notification' ? (
                              <span className="badge badge-cyan" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                                AUTO
                              </span>
                            ) : (
                              <span className="badge badge-neutral" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                                MANUAL
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                            {tx.bankName} {tx.accountNumberMasked} • {formatDateTime(tx.transactionDate)}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div
                          className={`display-font tabular ${isCredit ? 'text-credit' : 'text-debit'}`}
                          style={{ fontWeight: 700, fontSize: '1.02rem' }}
                        >
                          {isCredit ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </div>
                        <span
                          className="badge"
                          style={{
                            background: `${tx.categoryColor}20`,
                            color: tx.categoryColor,
                            fontSize: '0.68rem',
                            padding: '2px 8px',
                            marginTop: 3,
                          }}
                        >
                          {tx.categoryName}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      <TransactionDrawer
        tx={selectedTx}
        categories={categories}
        currency={currency}
        onClose={() => setSelectedTx(null)}
        onUpdated={(updated) => {
          setSelectedTx(updated);
          loadData();
        }}
        onEdit={(txToEdit) => {
          setSelectedTx(null);
          setEditingTx(txToEdit);
          setTxModalOpen(true);
        }}
        onDeleted={() => loadData()}
      />

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSaved={loadData}
        initialData={editingTx}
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
