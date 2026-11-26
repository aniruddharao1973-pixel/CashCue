import React, { useEffect, useState } from 'react';
import { Bell, Download, Fingerprint, Lock, Shield, Upload, User } from 'lucide-react';
import { notificationApi, settingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { downloadBlob, formatDateTime } from '../utils/format';
import NotificationSimulatorModal from '../components/NotificationSimulatorModal';

export default function SettingsPage() {
  const { user, updateUserState, lockApp } = useAuth();
  const { theme, setTheme } = useTheme();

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

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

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

  const flash = (msg) => {
    setError('');
    setMessage(msg);
    setTimeout(() => setMessage(''), 3500);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await settingsApi.updateProfile({ fullName, phone });
      updateUserState(res.settings);
      flash('Profile updated successfully.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update profile');
    }
  };

  const handleUpdatePreferences = async (patch) => {
    try {
      const res = await settingsApi.updatePreferences(patch);
      updateUserState(res.settings);
      if (patch.theme) setTheme(patch.theme);
      flash('Preferences saved.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save preferences');
    }
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    try {
      const res = await settingsApi.updatePin({ enabled: true, pin: pinInput });
      setPinEnabled(true);
      setPinInput('');
      updateUserState(res.settings);
      flash('App PIN Lock enabled.');
    } catch (err) {
      setError(err.response?.data?.error || 'PIN must be 4 to 6 digits');
    }
  };

  const handleDisablePin = async () => {
    try {
      const res = await settingsApi.updatePin({ enabled: false });
      setPinEnabled(false);
      updateUserState(res.settings);
      flash('App PIN Lock disabled.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to disable PIN');
    }
  };

  const handleBackup = async () => {
    try {
      const data = await settingsApi.backup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      downloadBlob(blob, `cashcue-backup-${new Date().toISOString().slice(0, 10)}.json`);
      flash('Backup downloaded.');
    } catch {
      setError('Failed to generate backup');
    }
  };

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await settingsApi.restore(json);
      flash(`Restore complete: ${res.restoredTransactions} new transactions imported.`);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid backup file');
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
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings &amp; Security</h1>
          <p className="page-subtitle">Profile, PIN lock, biometric authentication, theme, notifications, and backups</p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <User size={18} />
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

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Shield size={18} />
            <h3 style={{ margin: 0 }}>Security (App PIN &amp; Biometric)</h3>
          </div>

          <form onSubmit={handleSavePin} style={{ marginBottom: 16 }}>
            <div className="field">
              <label>App PIN Lock ({pinEnabled ? 'Active' : 'Off'})</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  className="input"
                  placeholder="Enter 4-6 digit PIN"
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Fingerprint size={18} />
              <div>
                <div style={{ fontWeight: 600 }}>Biometric Authentication</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Used on Android devices with fingerprint / face unlock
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

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Currency &amp; Theme</h3>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            <div>
              <div style={{ fontWeight: 600 }}>Dark Theme</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Switch between Light and Dark appearance
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={theme === 'dark'}
                onChange={(e) => handleUpdatePreferences({ theme: e.target.checked ? 'dark' : 'light' })}
              />
              <span className="slider" />
            </label>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Backup &amp; Restore</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Export all transactions, bank accounts, and custom categories as JSON, or restore from a previous CashCue backup.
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

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={18} />
            <h3 style={{ margin: 0 }}>Notification Access &amp; Recent Detection Logs</h3>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
              <span>Android Access Active</span>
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
              Test Bank Notification
            </button>
          </div>
        </div>

        {logs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            No bank notification events recorded yet. Use the CashCue Android app with Notification Access enabled or click &quot;Test Bank Notification&quot;.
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
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>{formatDateTime(log.receivedAt)}</td>
                    <td style={{ fontWeight: 600 }}>{log.title || '-'}</td>
                    <td style={{ fontSize: '0.84rem', maxWidth: 360 }}>{log.body}</td>
                    <td>
                      <span
                        className={`badge ${
                          log.status === 'processed' ? 'badge-credit' : 'badge-neutral'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{log.reason}</td>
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
