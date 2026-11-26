import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Camera,
  ChevronDown,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Tags,
  Wallet,
} from 'lucide-react';
import { bankApi, categoryApi, settingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import AvatarBadge from './AvatarBadge';
import CommandPalette from './CommandPalette';
import TransactionModal from './TransactionModal';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', mobileLabel: 'Home', icon: LayoutDashboard },
  { to: '/transactions', label: 'Ledger', mobileLabel: 'Ledger', icon: ArrowLeftRight },
  { to: '/banks', label: 'Banks', mobileLabel: 'Banks', icon: Landmark },
  { to: '/categories', label: 'Categories', mobileLabel: 'Tags', icon: Tags },
  { to: '/reports', label: 'Analytics', mobileLabel: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

export default function Layout() {
  const { user, logout, lockApp, updateUserState } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickTxOpen, setQuickTxOpen] = useState(false);
  const [banks, setBanks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [refreshToken, setRefreshToken] = useState(0);

  const menuRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const openQuickTx = async () => {
    try {
      const [bankRes, catRes] = await Promise.all([bankApi.list(), categoryApi.list()]);
      setBanks(bankRes.banks || []);
      setCategories(catRes.categories || []);
    } catch {
      // ignore
    }
    setQuickTxOpen(true);
  };

  const handleToggleTheme = async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    try {
      const res = await settingsApi.updatePreferences({ theme: nextTheme });
      if (res.settings) updateUserState(res.settings);
    } catch {
      // Theme toggled locally
    }
  };

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    toast.info('Signed out of CashCue');
    navigate('/auth');
  };

  return (
    <div className="cc-shell">
      <div className="cc-header-wrap">
        <header className="cc-header">
          <div className="cc-brand">
            <div className="cc-brand-mark">
              <Wallet size={20} strokeWidth={2.4} />
            </div>
            <div>
              <div className="cc-brand-title">CashCue</div>
              <div className="cc-brand-sub">Obsidian Ledger</div>
            </div>
          </div>

          <nav className="cc-nav-dock" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `cc-nav-pill ${isActive ? 'active' : ''}`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="cc-header-actions">
            <span className="live-sync-pill" title="Real-time Bank & UPI Sync">
              <span className="radar-dot" />
              <span>LIVE SYNC</span>
            </span>

            <button
              type="button"
              className="cc-cmd-btn"
              onClick={() => setCmdOpen(true)}
              title="Quick Search & Actions (Ctrl+K)"
            >
              <Search size={14} />
              <span className="cc-cmd-label">Search</span>
              <span className="cc-kbd">Ctrl K</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="cc-theme-toggle"
              data-dark={theme === 'dark'}
              onClick={handleToggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              <span className="cc-theme-track-icons" aria-hidden="true">
                <Sun size={12} />
                <Moon size={12} />
              </span>
              <span className="cc-theme-thumb">
                <span className="cc-theme-thumb-icon">
                  {theme === 'dark' ? <Moon size={14} strokeWidth={2.3} /> : <Sun size={14} strokeWidth={2.3} />}
                </span>
              </span>
            </button>

            {user?.pinEnabled && (
              <button
                type="button"
                className="cc-icon-btn"
                onClick={lockApp}
                title="Lock CashCue Vault"
              >
                <Lock size={16} />
              </button>
            )}

            <div className="cc-user-menu-wrap" ref={menuRef}>
              <button
                type="button"
                className="cc-user-trigger"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <AvatarBadge
                  name={user?.fullName || user?.email || 'CC'}
                  photo={user?.profilePhoto || ''}
                  circle
                  size={32}
                />
                <span className="cc-user-name">
                  {user?.fullName?.split(' ')[0] || 'Account'}
                </span>
                <ChevronDown size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </button>

              {menuOpen && (
                <div className="cc-user-dropdown">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px 12px',
                      borderBottom: '1px solid var(--border)',
                      marginBottom: 6,
                    }}
                  >
                    <AvatarBadge
                      name={user?.fullName || user?.email || 'CC'}
                      photo={user?.profilePhoto || ''}
                      circle
                      size={38}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{user?.fullName}</div>
                      <div
                        style={{
                          fontSize: '0.74rem',
                          color: 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {user?.email}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="cc-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      openQuickTx();
                    }}
                  >
                    <Plus size={15} style={{ color: 'var(--primary)' }} />
                    <span>Add Transaction</span>
                  </button>
                  <button
                    type="button"
                    className="cc-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/settings');
                    }}
                  >
                    <Camera size={15} style={{ color: 'var(--cyan)' }} />
                    <span>Profile &amp; Photo</span>
                  </button>
                  <button
                    type="button"
                    className="cc-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/settings');
                    }}
                  >
                    <Settings size={15} />
                    <span>Settings &amp; Security</span>
                  </button>
                  <button
                    type="button"
                    className="cc-dropdown-item danger"
                    onClick={handleLogout}
                  >
                    <LogOut size={15} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
      </div>

      <main className="cc-main">
        <Outlet context={{ refreshToken, bumpRefresh: () => setRefreshToken((n) => n + 1) }} />
      </main>

      <nav className="cc-mobile-dock" aria-label="Mobile navigation">
        {NAV_ITEMS.filter((i) => i.to !== '/categories').map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `cc-mobile-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onToggleTheme={handleToggleTheme}
        onOpenAddTx={openQuickTx}
      />

      <TransactionModal
        open={quickTxOpen}
        onClose={() => setQuickTxOpen(false)}
        onSaved={() => setRefreshToken((n) => n + 1)}
        banks={banks}
        categories={categories}
      />
    </div>
  );
}
