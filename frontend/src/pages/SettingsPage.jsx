import React, { useEffect, useState } from 'react';
import {
  Bell,
  Download,
  Fingerprint,
  Lock,
  Moon,
  Palette,
  RefreshCw,
  Shield,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import { notificationApi, settingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { downloadBlob, formatDateTime } from '../utils/format';
import NotificationSimulatorModal from '../components/NotificationSimulatorModal';

const SETTINGS_TABS = [
  { key: 'profile', label: 'Profile', icon: User },
  { key: 'security', label: 'Security Vault', icon: Shield },
  { key: 'appearance', label: 'Appearance', icon: Palette },
  { key: 'notifications', label: 'Notifications & Logs', icon: Bell },
  { key: 'backup', label: 'Backup & Restore', icon: Download },
];

export default function SettingsPage() {
  const { user, updateUserState, lockApp } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('profile');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [biometricEnabled, setBiometricEnabled] = useState(Boolean(user?.biometricEnabled));
  const [notificationAccessEnabled, setNotificationAccessEnabled] = useState(
    Boolean(user?.notificationAccessEnabled)
  );
  const [pinEnabled, setPinEnabled] = useState(Boolean(user?.pinEnabled));
  const [pinInput, setPinInput] = useState('');
  const [logs, setLogs] = useState([]);
  const [simOpen, setSimOpen] = useState(false);

  useEffect(() => {
    settingsApi
      .get()
      .then((res) => {
        const s = res.settings;
        setFullName(s.fullName || '');
        setPhone(s.phone || '');
        setCurrency(s.currency || 'INR');
        setBiometricEnabled(Boolean(s.biometricEnabled));
        setNotificationAccessEnabled(Boolean(s.notificationAccessEnabled));
        setPinEnabled(Boolean(s.pinEnabled));
        updateUserState(s);
      })
      .catch(() => {});

    notificationApi
      .logs()
      .then((res) => setLogs(res.logs || []))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await settingsApi.updateProfile({ fullName, phone });
      updateUserState(res.settings);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update profile');
    }
  };

  const handleUpdatePreferences = async (patch) => {
    try {
      const res = await settingsApi.updatePreferences(patch);
      updateUserState(res.settings);
      if (patch.theme) setTheme(patch.theme);
      toast.success('Preferences saved');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save preferences');
    }
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    try {
      const res = await settingsApi.updatePin({ enabled: true, pin: pinInput });
      setPinEnabled(true);
      setPinInput('');
      updateUserState(res.settings);
      toast.success('App PIN Vault enabled');
    } catch (err) {
      toast.error(err.response?.data?.error || 'PIN must be 4 to 6 digits');
    }
  };

  const handleDisablePin = async () => {
    try {
      const res = await settingsApi.updatePin({ enabled: false });
      setPinEnabled(false);
      updateUserState(res.settings);
      toast.info('App PIN Vault disabled');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to disable PIN');
    }
  };

  const handleBackup = async () => {
    try {
      const data = await settingsApi.backup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      downloadBlob(blob, `cashcue-backup-${new Date().toISOString().slice(0, 10)}.json`);
      toast.success('Backup JSON downloaded');
    } catch {
      toast.error('Failed to generate backup');
    }
  };

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await settingsApi.restore(json);
      toast.success(`Restore complete: ${res.restoredTransactions} new transactions imported`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Invalid backup file');
    } finally {
      e.target.value = '';
    }
  };

  const refreshLogs = () => {
    notificationApi
      .logs()
      .then((res) => setLogs(res.logs || []))
      .catch(() => {});
  };

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">Settings &amp; Security</h1>
          <p className="page-subtitle">
            Manage profile, PIN &amp; biometric vault, theme preferences, notification logs &amp; backups
          </p>
        </div>
      </div>

      <div style={{ marginBottom: 20, overflowX: 'auto' }}>
        <div className="tabs">
          {SETTINGS_TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
                onClick={() => setActiveTab(t.key)}
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'profile' && (
        <div className="card animate-in" style={{ maxWidth: 640 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 18 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <User size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>Account Profile</h3>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Synced across your web &amp; Android devices
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveProfile}>
            <div className="field">
              <label>Email Address</label>
              <input className="input" value={user?.email || ''} disabled />
            </div>
            <div className="field">
              <label>Full Name</label>
              <input
                className="input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Phone Number</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary">
              Save Profile Changes
            </button>
          </form>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="card animate-in" style={{ maxWidth: 640 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <div className="kpi-icon-box" style={{ background: 'var(--credit-soft)', color: 'var(--credit)' }}>
                <Shield size={18} />
              </div>
              <div>
                <h3 style={{ margin: 0 }}>Security Vault</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Protect ledger access with a 4–6 digit PIN &amp; Android biometrics
                </div>
              </div>
            </div>
            <span className={`badge ${pinEnabled ? 'badge-credit' : 'badge-neutral'}`}>
              PIN: {pinEnabled ? 'Active' : 'Off'}
            </span>
          </div>

          <form onSubmit={handleSavePin} style={{ marginBottom: 16 }}>
            <div className="field">
              <label>Set or Update App PIN (4–6 digits)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  className="input mono"
                  placeholder="Enter 4–6 digit PIN"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                  required
                />
                <button type="submit" className="btn btn-primary">
                  <Lock size={15} />
                  <span>{pinEnabled ? 'Update' : 'Enable'}</span>
                </button>
              </div>
            </div>
          </form>

          {pinEnabled && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
              <button type="button" className="btn btn-sm" onClick={lockApp}>
                <Lock size={14} />
                <span>Lock Vault Now</span>
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={handleDisablePin}>
                Disable PIN Lock
              </button>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingTop: 16,
              borderTop: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <Fingerprint size={20} style={{ color: 'var(--primary)' }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Biometric Unlock</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Use Fingerprint / Face unlock on supported Android devices
                </div>
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={biometricEnabled}
                onChange={(e) => {
                  setBiometricEnabled(e.target.checked);
                  handleUpdatePreferences({ biometricEnabled: e.target.checked });
                }}
              />
              <span className="slider" />
            </label>
          </div>
        </div>
      )}

      {activeTab === 'appearance' && (
        <div className="card animate-in" style={{ maxWidth: 680 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 18 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Palette size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>Appearance &amp; Currency</h3>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Theme choice syncs automatically to your CashCue account
              </div>
            </div>
          </div>

          <div className="field" style={{ marginBottom: 18 }}>
            <label>Display Currency</label>
            <select
              className="select"
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value);
                handleUpdatePreferences({ currency: e.target.value });
              }}
            >
              <option value="INR">INR (₹) — Indian Rupee</option>
            </select>
          </div>

          <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <button
              type="button"
              onClick={() => handleUpdatePreferences({ theme: 'light' })}
              style={{
                padding: 16,
                borderRadius: 16,
                border: theme === 'light' ? '2px solid var(--primary)' : '1px solid var(--border)',
                background: theme === 'light' ? 'var(--primary-soft)' : 'var(--surface-alt)',
                color: 'var(--text)',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div
                style={{
                  height: 68,
                  borderRadius: 10,
                  background: '#f4f6f8',
                  border: '1px solid #e2e8f0',
                  padding: 8,
                  marginBottom: 10,
                }}
              >
                <div style={{ width: '55%', height: 8, borderRadius: 4, background: '#059669', marginBottom: 6 }} />
                <div style={{ width: '80%', height: 6, borderRadius: 4, background: '#cbd5e1', marginBottom: 4 }} />
                <div style={{ width: '40%', height: 6, borderRadius: 4, background: '#e2e8f0' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700 }}>
                <Sun size={16} />
                <span>Porcelain Light</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleUpdatePreferences({ theme: 'dark' })}
              style={{
                padding: 16,
                borderRadius: 16,
                border: theme === 'dark' ? '2px solid var(--primary)' : '1px solid var(--border)',
                background: theme === 'dark' ? 'var(--primary-soft)' : 'var(--surface-alt)',
                color: 'var(--text)',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div
                style={{
                  height: 68,
                  borderRadius: 10,
                  background: '#07090d',
                  border: '1px solid rgba(255,255,255,0.12)',
                  padding: 8,
                  marginBottom: 10,
                }}
              >
                <div style={{ width: '55%', height: 8, borderRadius: 4, background: '#10b981', marginBottom: 6 }} />
                <div style={{ width: '80%', height: 6, borderRadius: 4, background: '#1e293b', marginBottom: 4 }} />
                <div style={{ width: '40%', height: 6, borderRadius: 4, background: '#334155' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700 }}>
                <Moon size={16} />
                <span>Obsidian Dark</span>
              </div>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="card animate-in">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <div className="kpi-icon-box" style={{ background: 'var(--cyan-soft)', color: 'var(--cyan)' }}>
                <Bell size={18} />
              </div>
              <div>
                <h3 style={{ margin: 0 }}>Notification Engine &amp; Audit Trail</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Every processed, merged companion alert, and ignored OTP log
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 600 }}>
                <span>Android Listener</span>
                <span className="switch">
                  <input
                    type="checkbox"
                    checked={notificationAccessEnabled}
                    onChange={(e) => {
                      setNotificationAccessEnabled(e.target.checked);
                      handleUpdatePreferences({ notificationAccessEnabled: e.target.checked });
                    }}
                  />
                  <span className="slider" />
                </span>
              </label>
              <button type="button" className="btn btn-sm" onClick={refreshLogs}>
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setSimOpen(true)}>
                Test Auto-Parser
              </button>
            </div>
          </div>

          {logs.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              No bank notification events recorded yet. Enable Notification Access on Android or click &quot;Test Auto-Parser&quot;.
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Title</th>
                    <th>Message</th>
                    <th>Status</th>
                    <th>Parser Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.slice(0, 20).map((log) => (
                    <tr key={log.id}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {formatDateTime(log.receivedAt)}
                      </td>
                      <td style={{ fontWeight: 700 }}>{log.title || '-'}</td>
                      <td style={{ fontSize: '0.83rem', maxWidth: 340 }}>{log.body}</td>
                      <td>
                        <span
                          className={`badge ${
                            log.status === 'processed'
                              ? 'badge-credit'
                              : log.status === 'ignored'
                                ? 'badge-debit'
                                : 'badge-neutral'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{log.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'backup' && (
        <div className="card animate-in" style={{ maxWidth: 640 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 14 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
              <Download size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>JSON Backup &amp; Restore</h3>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Export your entire ledger cleanly or restore without creating duplicates
              </div>
            </div>
          </div>

          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: 0 }}>
            Backups include all linked bank accounts, custom categories, and transactions. Restoring safely skips duplicates.
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={handleBackup}>
              <Download size={16} />
              <span>Download JSON Backup</span>
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              <Upload size={16} />
              <span>Restore from JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFile}
                style={{ display: 'none' }}
              />
            </label>
          </div>
        </div>
      )}

      <NotificationSimulatorModal open={simOpen} onClose={() => setSimOpen(false)} onIngested={refreshLogs} />
    </div>
  );
}
