import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  BellRing,
  Landmark,
  LayoutDashboard,
  Lock,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Tags,
  X,
} from 'lucide-react';
import { transactionApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import AvatarBadge from './AvatarBadge';

const NAV_COMMANDS = [
  { label: 'Overview Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Transaction Ledger', path: '/transactions', icon: ArrowLeftRight },
  { label: 'Bank Accounts & Sync', path: '/banks', icon: Landmark },
  { label: 'Expense Categories', path: '/categories', icon: Tags },
  { label: 'Analytics & Reports', path: '/reports', icon: BarChart3 },
  { label: 'Settings & Security', path: '/settings', icon: Settings },
];

export default function CommandPalette({
  open,
  onClose,
  onToggleTheme,
  onOpenAddTx,
  onOpenSimulator,
}) {
  const navigate = useNavigate();
  const { user, lockApp } = useAuth();
  const { theme } = useTheme();
  const currency = user?.currency || 'INR';

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }

    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      transactionApi
        .list({ search: q, limit: 6 })
        .then((res) => {
          if (!cancelled) setResults(res.transactions || []);
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  if (!open) return null;

  const filteredNav = NAV_COMMANDS.filter((n) =>
    n.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cmd-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '14px 18px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <Search size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search transactions, merchants, UPI refs, or jump to a page..."
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              color: 'var(--text)',
              outline: 'none',
              fontSize: '0.96rem',
            }}
          />
          <button
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            aria-label="Close command palette"
          >
            <X size={14} />
          </button>
        </div>

        <div style={{ maxHeight: 420, overflowY: 'auto', padding: 12 }}>
          {query.trim() && (
            <div style={{ marginBottom: 14 }}>
              <div className="kpi-label" style={{ fontSize: '0.68rem', padding: '4px 10px 8px' }}>
                {searching ? 'Searching transactions...' : `Matching Transactions (${results.length})`}
              </div>
              {results.length === 0 && !searching ? (
                <div style={{ padding: '8px 12px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  No matching transactions found.
                </div>
              ) : (
                results.map((tx) => {
                  const isCredit = tx.type === 'credit';
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      className="cmd-item"
                      onClick={() => {
                        onClose();
                        navigate(`/transactions/${tx.id}`);
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <AvatarBadge name={tx.counterparty || tx.bankName} type={tx.type} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                            {tx.counterparty || tx.bankName}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {tx.bankName} • {formatDateTime(tx.transactionDate)}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`tabular ${isCredit ? 'text-credit' : 'text-debit'}`}
                        style={{ fontWeight: 800, fontSize: '0.9rem' }}
                      >
                        {isCredit ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}

          <div style={{ marginBottom: 12 }}>
            <div className="kpi-label" style={{ fontSize: '0.68rem', padding: '4px 10px 6px' }}>
              Quick Actions
            </div>
            <button
              type="button"
              className="cmd-item"
              onClick={() => {
                onClose();
                onOpenAddTx();
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Plus size={16} style={{ color: 'var(--primary)' }} />
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>Record Manual Transaction</span>
              </div>
              <span className="badge badge-primary">Action</span>
            </button>
            <button
              type="button"
              className="cmd-item"
              onClick={() => {
                onClose();
                onOpenSimulator();
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BellRing size={16} style={{ color: 'var(--cyan)' }} />
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>Simulate Bank Notification</span>
              </div>
              <span className="badge badge-cyan">Parser</span>
            </button>
            <button
              type="button"
              className="cmd-item"
              onClick={() => {
                onToggleTheme();
                onClose();
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
                </span>
              </div>
            </button>
            {user?.pinEnabled && (
              <button
                type="button"
                className="cmd-item"
                onClick={() => {
                  onClose();
                  lockApp();
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Lock size={16} />
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>Lock CashCue Vault</span>
                </div>
              </button>
            )}
          </div>

          {filteredNav.length > 0 && (
            <div>
              <div className="kpi-label" style={{ fontSize: '0.68rem', padding: '4px 10px 6px' }}>
                Navigate
              </div>
              {filteredNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    className="cmd-item"
                    onClick={() => {
                      onClose();
                      navigate(item.path);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Icon size={16} style={{ color: 'var(--text-muted)' }} />
                      <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{item.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
