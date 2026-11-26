import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, Eye, EyeOff, Lock, PieChart, ShieldCheck, Wallet } from 'lucide-react';
import { authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FEATURES = [
  {
    icon: BellRing,
    title: 'Instant Bank & UPI Detection',
    desc: 'Captures real debits and credits from Android notifications automatically while filtering out OTPs and spam.',
  },
  {
    icon: PieChart,
    title: 'Smart Categorization & Reports',
    desc: 'Auto-classifies merchants across 10 categories with daily, monthly, CSV, and Excel insights.',
  },
  {
    icon: ShieldCheck,
    title: 'App PIN, Biometric & Cloud Sync',
    desc: 'Synchronized securely across Web and Android with PIN lock and full JSON backup/restore.',
  },
];

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { loginSuccess } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data =
        mode === 'register'
          ? await authApi.register({ fullName, email, password, phone })
          : await authApi.login({ email, password });
      loginSuccess(data);
      toast.success(`Welcome${data.user?.fullName ? `, ${data.user.fullName}` : ''}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || 'Authentication failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <section className="auth-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-icon">
            <Wallet size={22} />
          </div>
          <span style={{ fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            CashCue
          </span>
        </div>

        <div style={{ maxWidth: 460, position: 'relative', zIndex: 1 }}>
          <span
            className="badge"
            style={{
              background: 'rgba(255,255,255,0.12)',
              color: '#93c5fd',
              marginBottom: 16,
            }}
          >
            CASHCUE V1.0 • WEB &amp; ANDROID
          </span>
          <h1 style={{ fontSize: '2.35rem', lineHeight: 1.15, margin: '0 0 14px', fontWeight: 800 }}>
            Every bank debit &amp; credit, tracked effortlessly.
          </h1>
          <p style={{ margin: '0 0 32px', opacity: 0.78, fontSize: '1rem' }}>
            Automated notification tracking synchronized across your Android device and web dashboard in real time.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.1)',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={19} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{f.title}</div>
                    <div style={{ fontSize: '0.84rem', opacity: 0.72 }}>{f.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ fontSize: '0.8rem', opacity: 0.6, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Lock size={14} />
          <span>Encrypted JWT authentication &amp; PostgreSQL persistence</span>
        </div>
      </section>

      <section style={{ display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card animate-in" style={{ width: '100%', maxWidth: 430, padding: 30 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <div className="brand-icon">
              <Wallet size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontWeight: 800 }}>
                {mode === 'login' ? 'Welcome back' : 'Create account'}
              </h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {mode === 'login'
                  ? 'Sign in to access your CashCue ledger'
                  : 'Start tracking bank notifications in seconds'}
              </div>
            </div>
          </div>

          <div className="tabs" style={{ width: '100%', marginBottom: 20 }}>
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Login
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Register
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <div className="field">
                  <label>Full Name</label>
                  <input
                    className="input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aniruddha Rao"
                    required
                  />
                </div>
                <div className="field">
                  <label>Phone Number (optional)</label>
                  <input
                    className="input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </div>
              </>
            )}

            <div className="field">
              <label>Email Address</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="field">
              <label>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  style={{ paddingRight: 42 }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '11px 16px', marginTop: 4 }}
              disabled={submitting}
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
