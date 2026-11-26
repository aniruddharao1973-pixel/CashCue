import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { notificationApi, settingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { downloadBlob, formatDateTime } from '../utils/format';
import AvatarBadge from '../components/AvatarBadge';

const SETTINGS_TABS = [
  { key: 'profile', label: 'Profile & Photo', icon: User },
  { key: 'security', label: 'Security Vault & Activity', icon: Shield },
  { key: 'appearance', label: 'Appearance', icon: Palette },
  { key: 'notifications', label: 'Notifications & Logs', icon: Bell },
  { key: 'backup', label: 'Backup & Restore', icon: Download },
];

const AUTO_LOCK_OPTIONS = [
  { value: 30, label: '30 sec' },
  { value: 60, label: '1 min (Recommended)' },
  { value: 120, label: '2 min' },
  { value: 300, label: '5 min' },
  { value: 600, label: '10 min' },
  { value: 0, label: 'Off' },
];

function compressImageToSquareBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Could not load selected image'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

function formatAutoLockLabel(seconds) {
  const s = Number(seconds ?? 60);
  if (s === 0) return 'Disabled';
  if (s < 60) return `${s}s inactivity`;
  if (s === 60) return '1 min (60s)';
  return `${Math.round(s / 60)} min`;
}

export default function SettingsPage() {
  const { user, updateUserState, lockApp } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('profile');
  const [activityTab, setActivityTab] = useState('logins'); // 'logins' | 'failed'
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profilePhoto, setProfilePhoto] = useState(user?.profilePhoto || '');
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [notificationAccessEnabled, setNotificationAccessEnabled] = useState(
    Boolean(user?.notificationAccessEnabled)
  );
  const [pinEnabled, setPinEnabled] = useState(Boolean(user?.pinEnabled));
  const [autoLockSeconds, setAutoLockSeconds] = useState(Number(user?.autoLockSeconds ?? 60));
  const [pinInput, setPinInput] = useState('');
  const [logs, setLogs] = useState([]);
  const [securityActivity, setSecurityActivity] = useState({
    loginActivity: [],
    failedAttempts: [],
    summary: { totalLogins: 0, failedTotal: 0, failedLast24h: 0, lastLoginAt: null, autoLockSeconds: 60 },
  });
  const [loadingActivity, setLoadingActivity] = useState(false);

  const loadSecurityActivity = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const data = await settingsApi.securityActivity();
      setSecurityActivity(data);
    } catch {
      // ignore transient failures
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  useEffect(() => {
    settingsApi
      .get()
      .then((res) => {
        const s = res.settings;
        setFullName(s.fullName || '');
        setPhone(s.phone || '');
        if (s.profilePhoto !== undefined) setProfilePhoto(s.profilePhoto || '');
        setCurrency(s.currency || 'INR');
        setNotificationAccessEnabled(Boolean(s.notificationAccessEnabled));
        setPinEnabled(Boolean(s.pinEnabled));
        setAutoLockSeconds(Number(s.autoLockSeconds ?? 60));
        updateUserState(s);
      })
      .catch(() => {});

    notificationApi
      .logs()
      .then((res) => setLogs(res.logs || []))
      .catch(() => {});

    loadSecurityActivity();
  }, [loadSecurityActivity]);

  const persistPhotoCache = (nextPhoto) => {
    if (!user?.email) return;
    const key = `cashcue_avatar_${user.email}`;
    try {
      if (nextPhoto) localStorage.setItem(key, nextPhoto);
      else localStorage.removeItem(key);
    } catch {
      // ignore
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToSquareBase64(file);
      setProfilePhoto(dataUrl);
      persistPhotoCache(dataUrl);
      const res = await settingsApi.updateProfile({ fullName, phone, profilePhoto: dataUrl });
      updateUserState({ ...res.settings, profilePhoto: res.settings?.profilePhoto || dataUrl });
      toast.success('Profile photo updated');
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Could not update photo');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setProfilePhoto('');
    persistPhotoCache('');
    try {
      const res = await settingsApi.updateProfile({ fullName, phone, profilePhoto: '' });
      updateUserState({ ...res.settings, profilePhoto: '' });
      toast.info('Profile photo removed');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to remove photo');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await settingsApi.updateProfile({ fullName, phone, profilePhoto });
      updateUserState({ ...res.settings, profilePhoto: res.settings?.profilePhoto ?? profilePhoto });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update profile');
    }
  };

  const handleUpdatePreferences = async (patch) => {
    const isThemeOnly = Boolean(patch.theme) && Object.keys(patch).length === 1;
    if (patch.theme) setTheme(patch.theme);
    if (patch.autoLockSeconds !== undefined) setAutoLockSeconds(Number(patch.autoLockSeconds));
    try {
      const res = await settingsApi.updatePreferences(patch);
      updateUserState(res.settings);
      if (res.settings?.autoLockSeconds !== undefined) {
        setAutoLockSeconds(Number(res.settings.autoLockSeconds));
      }
      if (!isThemeOnly) {
        toast.success(
          patch.autoLockSeconds !== undefined
            ? `Auto-Lock set to ${formatAutoLockLabel(patch.autoLockSeconds)}`
            : 'Preferences saved'
        );
      }
    } catch (err) {
      if (!isThemeOnly) {
        toast.error(err.response?.data?.error || 'Failed to save preferences');
      }
    }
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      toast.error('PIN must be exactly 4 digits');
      return;
    }
    try {
      const res = await settingsApi.updatePin({ enabled: true, pin: pinInput });
      setPinEnabled(true);
      setPinInput('');
      updateUserState(res.settings);
      toast.success('4-Digit Security PIN updated');
      loadSecurityActivity();
    } catch (err) {
      toast.error(err.response?.data?.error || 'PIN must be exactly 4 digits');
    }
  };

  const handleDisablePin = async () => {
    try {
      const res = await settingsApi.updatePin({ enabled: false });
      setPinEnabled(false);
      updateUserState(res.settings);
      toast.info('4-Digit Security PIN disabled');
      loadSecurityActivity();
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

  const { summary } = securityActivity;

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">Settings &amp; Security</h1>
          <p className="page-subtitle">
            Manage profile identity, 4-digit PIN vault, 60s inactivity auto-lock, login activity &amp; backups
          </p>
        </div>
        {pinEnabled && (
          <button type="button" className="btn btn-primary" onClick={() => lockApp('manual')}>
            <Lock size={15} />
            <span>Lock Vault Now</span>
          </button>
        )}
      </div>

      {/* Top Full-Width Security KPI Strip */}
      <div className="security-kpi-grid animate-in">
        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="kpi-label">4-Digit Vault PIN</span>
            <div className="kpi-icon-box" style={{ background: 'var(--credit-soft)', color: 'var(--credit)' }}>
              <ShieldCheck size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: pinEnabled ? 'var(--credit)' : 'var(--warning)' }}>
            {pinEnabled ? 'Active' : 'Setup Needed'}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            PIN-only unlock on return
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="kpi-label">Auto-Lock Timer</span>
            <div className="kpi-icon-box" style={{ background: 'var(--cyan-soft)', color: 'var(--cyan)' }}>
              <Clock size={18} />
            </div>
          </div>
          <div className="kpi-value">{formatAutoLockLabel(autoLockSeconds)}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Locks automatically when idle
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="kpi-label">Login Activity</span>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Monitor size={18} />
            </div>
          </div>
          <div className="kpi-value">{summary.totalLogins || 0} Sign-Ins</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            {summary.lastLoginAt ? `Last: ${formatDateTime(summary.lastLoginAt)}` : 'Current session active'}
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="kpi-label">Failed Attempts</span>
            <div
              className="kpi-icon-box"
              style={{
                background: summary.failedLast24h > 0 ? 'var(--debit-soft)' : 'var(--surface-alt)',
                color: summary.failedLast24h > 0 ? 'var(--debit)' : 'var(--text-muted)',
              }}
            >
              <ShieldAlert size={18} />
            </div>
          </div>
          <div
            className="kpi-value"
            style={{ color: summary.failedLast24h > 0 ? 'var(--debit)' : 'var(--text)' }}
          >
            {summary.failedTotal || 0} Total
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            {summary.failedLast24h || 0} in the last 24 hours
          </div>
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
        <div className="settings-grid-2 animate-in">
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 22, flexWrap: 'wrap' }}>
              <AvatarBadge
                name={fullName || user?.email || 'CC'}
                photo={profilePhoto}
                circle
                size={84}
              />
              <div style={{ flex: 1, minWidth: 220 }}>
                <h3 style={{ margin: '0 0 4px' }}>{fullName || 'Your Profile'}</h3>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                  Upload a square profile photo synced across Web &amp; Android
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label className="btn btn-sm btn-primary" style={{ cursor: 'pointer' }}>
                    <Camera size={14} />
                    <span>{profilePhoto ? 'Change Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoUpload}
                      style={{ display: 'none' }}
                    />
                  </label>
                  {profilePhoto && (
                    <button type="button" className="btn btn-sm btn-danger" onClick={handleRemovePhoto}>
                      <Trash2 size={14} />
                      <span>Remove</span>
                    </button>
                  )}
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
                <label>Phone Number (used for OTP recovery too)</label>
                <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary">
                Save Profile Changes
              </button>
            </form>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="master-balance-card" style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span
                  className="badge"
                  style={{
                    background: 'rgba(16, 185, 129, 0.16)',
                    color: '#6ee7b7',
                    border: '1px solid rgba(16, 185, 129, 0.28)',
                  }}
                >
                  <ShieldCheck size={13} />
                  <span>ACCOUNT PROTECTION</span>
                </span>
                <span className="mono" style={{ fontSize: '0.78rem', opacity: 0.8 }}>
                  {currency} Vault
                </span>
              </div>

              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1.25rem' }}>
                  Zero-Friction Protected Ledger
                </h3>
                <p style={{ margin: 0, fontSize: '0.84rem', opacity: 0.78 }}>
                  Your account uses rate-limited bcrypt password auth, 6-digit OTP recovery, 4-digit PIN lock, and automatic {formatAutoLockLabel(autoLockSeconds)} session protection.
                </p>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    background: 'rgba(255,255,255,0.12)',
                    borderColor: 'rgba(255,255,255,0.2)',
                    color: '#fff',
                  }}
                  onClick={() => setActiveTab('security')}
                >
                  <Shield size={14} />
                  <span>Inspect Security Activity</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 10px' }}>How Auto-Lock Keeps Financial Data Safe</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  ['1. Authenticate', 'New users verify with Email + Password and create their 4-digit PIN once. Returning users unlock straight with PIN.'],
                  ['2. Work Inside Ledger', 'Browse balances, add transactions, and inspect analytics seamlessly.'],
                  ['3. Idle Detection', `If inactive for ${formatAutoLockLabel(autoLockSeconds)}, CashCue tracks idle time in the background.`],
                  ['4. Instant Vault Lock', 'Security PIN screen automatically overlays financial views until unlocked again.'],
                ].map(([stepTitle, stepDesc]) => (
                  <div key={stepTitle} className="activity-list-item">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{stepTitle}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{stepDesc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="settings-grid-2 animate-in">
          {/* Left column: PIN + Auto-Lock config */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <div className="kpi-icon-box" style={{ background: 'var(--credit-soft)', color: 'var(--credit)' }}>
                    <Shield size={18} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0 }}>Security Vault (4-Digit PIN)</h3>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Brute-force protected (max 5 wrong attempts / 15 min)
                    </div>
                  </div>
                </div>
                <span className={`badge ${pinEnabled ? 'badge-credit' : 'badge-neutral'}`}>
                  PIN: {pinEnabled ? 'Active (4-Digit)' : 'Off'}
                </span>
              </div>

              <form onSubmit={handleSavePin} style={{ marginBottom: 16 }}>
                <div className="field">
                  <label>Set or Change 4-Digit Security PIN</label>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      className="input mono"
                      placeholder="Enter 4-digit PIN"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      required
                    />
                    <button type="submit" className="btn btn-primary" disabled={pinInput.length !== 4}>
                      <Lock size={15} />
                      <span>{pinEnabled ? 'Update PIN' : 'Enable PIN'}</span>
                    </button>
                  </div>
                </div>
              </form>

              {pinEnabled && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-sm" onClick={() => lockApp('manual')}>
                    <Lock size={14} />
                    <span>Lock Vault Now</span>
                  </button>
                  <button type="button" className="btn btn-sm btn-danger" onClick={handleDisablePin}>
                    Disable PIN Lock
                  </button>
                </div>
              )}
            </div>

            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 14 }}>
                <div className="kpi-icon-box" style={{ background: 'var(--cyan-soft)', color: 'var(--cyan)' }}>
                  <Clock size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0 }}>Auto-Lock Inactivity Timeout</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Automatically displays security lock after selected idle duration (default 60s)
                  </div>
                </div>
              </div>

              <div className="auto-lock-pills">
                {AUTO_LOCK_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`auto-lock-pill ${autoLockSeconds === opt.value ? 'active' : ''}`}
                    onClick={() => handleUpdatePreferences({ autoLockSeconds: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div
                style={{
                  marginTop: 16,
                  padding: 12,
                  borderRadius: 12,
                  background: 'var(--surface-alt)',
                  border: '1px solid var(--border)',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                }}
              >
                {autoLockSeconds > 0
                  ? `Active: CashCue monitors mouse, keyboard & touch inactivity and locks automatically after ${autoLockSeconds} seconds.`
                  : 'Disabled: App stays unlocked during your session until manually locked or closed.'}
              </div>
            </div>
          </div>

          {/* Right column: Login Activity & Failed Attempts */}
          <div className="card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
                marginBottom: 16,
              }}
            >
              <div>
                <h3 style={{ margin: 0 }}>Security Activity Log</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Real-time audit of sign-ins, PIN updates &amp; failed attempts
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={loadSecurityActivity}
                disabled={loadingActivity}
              >
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="tabs" style={{ width: '100%', marginBottom: 16 }}>
              <button
                type="button"
                className={`tab-btn ${activityTab === 'logins' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setActivityTab('logins')}
              >
                <CheckCircle2 size={14} />
                <span>Login Activity ({securityActivity.loginActivity.length})</span>
              </button>
              <button
                type="button"
                className={`tab-btn ${activityTab === 'failed' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setActivityTab('failed')}
              >
                <AlertTriangle size={14} />
                <span>Failed Attempts ({securityActivity.failedAttempts.length})</span>
              </button>
            </div>

            {activityTab === 'logins' ? (
              securityActivity.loginActivity.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem', padding: '18px 0' }}>
                  No login activity recorded yet.
                </div>
              ) : (
                <div className="cc-scroll" style={{ maxHeight: 420, paddingRight: 4, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {securityActivity.loginActivity.map((evt) => (
                    <div key={evt.id} className="activity-list-item">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{evt.deviceLabel}</span>
                          <span className="badge badge-credit" style={{ fontSize: '0.68rem', padding: '2px 8px' }}>
                            {evt.eventType === 'password_reset'
                              ? 'OTP RESET'
                              : evt.eventType === 'pin_updated'
                                ? 'PIN UPDATED'
                                : 'SUCCESS'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                          {evt.reason} {evt.ipAddress ? `• IP ${evt.ipAddress}` : ''}
                        </div>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatDateTime(evt.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : securityActivity.failedAttempts.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem', padding: '18px 0' }}>
                Clean slate! Zero failed login or PIN attempts recorded.
              </div>
            ) : (
              <div className="cc-scroll" style={{ maxHeight: 420, paddingRight: 4, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {securityActivity.failedAttempts.map((evt) => (
                  <div key={evt.id} className="activity-list-item">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{evt.deviceLabel}</span>
                        <span className="badge badge-debit" style={{ fontSize: '0.68rem', padding: '2px 8px' }}>
                          {evt.eventType === 'pin_failed' ? 'PIN FAILED' : 'LOGIN FAILED'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                        {evt.reason} {evt.ipAddress ? `• IP ${evt.ipAddress}` : ''}
                      </div>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatDateTime(evt.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'appearance' && (
        <div className="card animate-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 18 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Palette size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>Appearance &amp; Currency</h3>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Theme choice syncs silently across Web &amp; Android
              </div>
            </div>
          </div>

          <div className="field" style={{ marginBottom: 18, maxWidth: 420 }}>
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

          <div className="grid-2" style={{ gap: 16 }}>
            <button
              type="button"
              className="theme-option-card"
              onClick={() => handleUpdatePreferences({ theme: 'light' })}
              style={{
                padding: 18,
                borderRadius: 16,
                border: theme === 'light' ? '2px solid var(--primary)' : '1px solid var(--border-strong)',
                background: theme === 'light' ? 'var(--primary-soft)' : 'var(--surface-alt)',
                color: 'var(--text)',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div
                style={{
                  height: 76,
                  borderRadius: 10,
                  background: '#eef2f7',
                  border: '1px solid #d6dfeb',
                  padding: 10,
                  marginBottom: 12,
                }}
              >
                <div style={{ width: '55%', height: 8, borderRadius: 4, background: '#059669', marginBottom: 6 }} />
                <div style={{ width: '80%', height: 6, borderRadius: 4, background: '#94a3b8', marginBottom: 4 }} />
                <div style={{ width: '40%', height: 6, borderRadius: 4, background: '#cbd5e1' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700 }}>
                <Sun size={16} />
                <span>Porcelain Light</span>
              </div>
            </button>

            <button
              type="button"
              className="theme-option-card"
              onClick={() => handleUpdatePreferences({ theme: 'dark' })}
              style={{
                padding: 18,
                borderRadius: 16,
                border: theme === 'dark' ? '2px solid var(--primary)' : '1px solid var(--border-strong)',
                background: theme === 'dark' ? 'var(--primary-soft)' : 'var(--surface-alt)',
                color: 'var(--text)',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div
                style={{
                  height: 76,
                  borderRadius: 10,
                  background: '#060910',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  padding: 10,
                  marginBottom: 12,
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
            </div>
          </div>

          {logs.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              No bank notification events recorded yet. Enable Notification Access in the CashCue Android app to capture bank &amp; UPI alerts.
            </p>
          ) : (
            <div className="table-wrap cc-scroll" style={{ maxHeight: 420 }}>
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
                  {logs.slice(0, 25).map((log) => (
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
        <div className="card animate-in">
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
    </div>
  );
}
