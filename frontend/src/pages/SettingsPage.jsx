import React, { useEffect, useState } from 'react';
import {
  Bell,
  Download,
  Fingerprint,
  Lock,
  Moon,
  Palette,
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

export default function SettingsPage() {
  const { user, updateUserState, lockApp } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();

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
      toast.success('Profile updated successfully');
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
      toast.success('App PIN Lock enabled');
    } catch (err) {
      toast.error(err.response?.data?.error || 'PIN must be 4 to 6 digits');
    }
  };

  const handleDisablePin = async () => {
    try {
      const res = await settingsApi.updatePin({ enabled: false });
      setPinEnabled(false);
      updateUserState(res.settings);
      toast.info('App PIN Lock disabled');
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
          <p className="page-subtitle">Profile, PIN &amp; biometric security, appearance, notifications, and backups</p>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card animate-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <User size={18} />
            </div>
            <h3 style={{ margin: 0 }}>User Profile</h3>
          </div>
          <form onSubmit={handleSaveProfile}>
            <div className="field">
              <label>Email</label>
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
              Save Profile
            </button>
          </form>
        </div>

        <div className="card animate-in">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="kpi-icon-box" style={{ background: 'var(--credit-soft)', color: 'var(--credit)' }}>
                <Shield size={18} />
              </div>
              <h3 style={{ margin: 0 }}>Security</h3>
            </div>
            <span className={`badge ${pinEnabled ? 'badge-credit' : 'badge-neutral'}`}>
              PIN: {pinEnabled ? 'Active' : 'Off'}
            </span>
          </div>

          <form onSubmit={handleSavePin} style={{ marginBottom: 14 }}>
            <div className="field">
              <label>App PIN Lock (4–6 digits)</label>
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
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button type="button" className="btn btn-sm" onClick={lockApp}>
                Lock App Now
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
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Fingerprint size={19} style={{ color: 'var(--primary)' }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Biometric Authentication</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Fingerprint / Face unlock on Android devices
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
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card animate-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Palette size={18} />
            </div>
            <h3 style={{ margin: 0 }}>Currency &amp; Appearance</h3>
          </div>

          <div className="field">
            <label>Currency</label>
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
            <button
              type="button"
              className="btn"
              onClick={() => handleUpdatePreferences({ theme: 'light' })}
              style={{
                borderColor: theme === 'light' ? 'var(--primary)' : 'var(--border)',
                background: theme === 'light' ? 'var(--primary-soft)' : 'var(--surface-alt)',
                color: theme === 'light' ? 'var(--primary)' : 'var(--text)',
              }}
            >
              <Sun size={16} />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => handleUpdatePreferences({ theme: 'dark' })}
              style={{
                borderColor: theme === 'dark' ? 'var(--primary)' : 'var(--border)',
                background: theme === 'dark' ? 'var(--primary-soft)' : 'var(--surface-alt)',
                color: theme === 'dark' ? 'var(--primary)' : 'var(--text)',
              }}
            >
              <Moon size={16} />
              <span>Dark Mode</span>
            </button>
          </div>
        </div>

        <div className="card animate-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
              <Download size={18} />
            </div>
            <h3 style={{ margin: 0 }}>Backup &amp; Restore</h3>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: 0 }}>
            Download your complete CashCue ledger as JSON or restore a previous backup cleanly without duplicates.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={handleBackup}>
              <Download size={16} />
              <span>Download Backup</span>
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              <Upload size={16} />
              <span>Restore Backup JSON</span>
              <input type="file" accept=".json,application/json" onChange={handleRestoreFile} style={{ display: 'none' }} />
            </label>
          </div>
        </div>
      </div>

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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Bell size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>Notification Access &amp; Detection Logs</h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Live audit trail of processed, merged, and ignored notifications
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 600 }}>
              <span>Android Access</span>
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
            <button className="btn btn-sm btn-primary" onClick={() => setSimOpen(true)}>
              Test Notification
            </button>
          </div>
        </div>

        {logs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            No bank notification events recorded yet. Enable Notification Access on Android or click &quot;Test Notification&quot;.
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
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 15).map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {formatDateTime(log.receivedAt)}
                    </td>
                    <td style={{ fontWeight: 600 }}>{log.title || '-'}</td>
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

      <NotificationSimulatorModal open={simOpen} onClose={() => setSimOpen(false)} onIngested={refreshLogs} />
    </div>
  );
}
