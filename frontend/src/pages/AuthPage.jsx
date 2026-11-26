import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  ShieldOff,
  User,
  Wallet,
} from 'lucide-react';
import { authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ForgotPasswordModal from '../components/ForgotPasswordModal';

const LIVE_FEED_PREVIEW = [
  {
    type: 'debit',
    title: 'SWIGGY • Kotak XX6272',
    sub: 'Auto-tagged Food & Dining',
    amount: '-₹450.00',
  },
  {
    type: 'credit',
    title: 'VAIBHAV VINOD • GPay + Kotak',
    sub: 'Merged companion notification cleanly',
    amount: '+₹2,500.00',
  },
  {
    type: 'ignored',
    title: 'Bank OTP Alert (654321)',
    sub: 'Automatically filtered out',
    amount: 'Ignored',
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
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [forgotOpen, setForgotOpen] = useState(false);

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
      setFailedAttempts(0);
      loginSuccess(data);
      toast.success(`Welcome${data.user?.fullName ? `, ${data.user.fullName}` : ''}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || 'Authentication failed';
      setError(msg);
      if (mode === 'login') {
        setFailedAttempts((n) => n + 1);
      }
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <section className="auth-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="cc-brand-mark">
            <Wallet size={21} strokeWidth={2.4} />
          </div>
          <div>
            <div className="display-font" style={{ fontSize: '1.3rem', fontWeight: 700, letterSpacing: '-0.03em' }}>
              CashCue
            </div>
            <div style={{ fontSize: '0.7rem', color: '#34d399', fontWeight: 700, letterSpacing: '0.09em' }}>
              OBSIDIAN FINTECH SUITE
            </div>
          </div>
        </div>

        <div style={{ maxWidth: 500, position: 'relative', zIndex: 1 }}>
          <span
            className="badge"
            style={{
              background: 'rgba(16, 185, 129, 0.16)',
              color: '#6ee7b7',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              marginBottom: 16,
            }}
          >
            <BellRing size={12} />
            <span>ZERO-EFFORT BANK &amp; UPI TRACKING</span>
          </span>
          <h1 style={{ fontSize: '2.55rem', lineHeight: 1.12, margin: '0 0 14px', fontWeight: 700, letterSpacing: '-0.03em' }}>
            Every debit &amp; credit captured the second it hits.
          </h1>
          <p style={{ margin: '0 0 28px', color: 'rgba(248, 250, 252, 0.72)', fontSize: '0.98rem' }}>
            Your Android notifications transform into categorized cashflow analytics, bank card balances, and exportable reports in real time.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {LIVE_FEED_PREVIEW.map((item) => {
              const isCredit = item.type === 'credit';
              const isDebit = item.type === 'debit';
              return (
                <div key={item.title} className="mock-notif-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: isCredit
                          ? 'rgba(16, 185, 129, 0.2)'
                          : isDebit
                            ? 'rgba(251, 113, 133, 0.2)'
                            : 'rgba(148, 163, 184, 0.16)',
                        color: isCredit ? '#34d399' : isDebit ? '#fb7185' : '#94a3b8',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {isCredit ? (
                        <ArrowDownLeft size={18} />
                      ) : isDebit ? (
                        <ArrowUpRight size={18} />
                      ) : (
                        <ShieldOff size={17} />
                      )}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{item.title}</div>
                      <div style={{ fontSize: '0.76rem', color: 'rgba(248, 250, 252, 0.62)' }}>{item.sub}</div>
                    </div>
                  </div>
                  <span
                    className="mono"
                    style={{
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      color: isCredit ? '#34d399' : isDebit ? '#fb7185' : '#94a3b8',
                    }}
                  >
                    {item.amount}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ fontSize: '0.8rem', color: 'rgba(248, 250, 252, 0.56)', display: 'flex', alignItems: 'center', gap: 7 }}>
          <Lock size={14} />
          <span>Encrypted JWT authentication, App PIN Vault &amp; PostgreSQL sync</span>
        </div>
      </section>

      <section style={{ display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card auth-card-elevated animate-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
            <div className="cc-brand-mark">
              <Wallet size={20} strokeWidth={2.4} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontWeight: 700 }}>
                {mode === 'login' ? 'Sign in to CashCue' : 'Create your account'}
              </h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {mode === 'login'
                  ? 'Access your synced notifications & ledger'
                  : 'Start tracking bank & UPI payments automatically'}
              </div>
            </div>
          </div>

          <div className="tabs" style={{ width: '100%', marginBottom: 20 }}>
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setMode('register');
                setError('');
                setFailedAttempts(0);
              }}
            >
              Create Account
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          {mode === 'login' && failedAttempts >= 2 && (
            <div className="cheeky-reset-card">
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                Psst… twice in a row! 😅 I think you forgot your password — let&apos;s rescue your vault with a quick OTP!
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => setForgotOpen(true)}
                >
                  Reset Password with OTP →
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <div className="field">
                  <label>Full Name</label>
                  <div className="input-icon-wrap">
                    <span className="input-icon-left">
                      <User size={16} />
                    </span>
                    <input
                      className="input input-with-icon"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aniruddha Rao"
                      required
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Phone Number (optional)</label>
                  <div className="input-icon-wrap">
                    <span className="input-icon-left">
                      <Phone size={16} />
                    </span>
                    <input
                      className="input input-with-icon"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="field">
              <label>Email Address</label>
              <div className="input-icon-wrap">
                <span className="input-icon-left">
                  <Mail size={16} />
                </span>
                <input
                  type="email"
                  className="input input-with-icon"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
            </div>

            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label>Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    style={{
                      border: 'none',
                      background: 'none',
                      color: 'var(--primary)',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="input-icon-wrap">
                <span className="input-icon-left">
                  <Lock size={16} />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input input-with-icon"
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
              style={{ width: '100%', minHeight: 46, marginTop: 8, fontSize: '0.92rem' }}
              disabled={submitting}
            >
              <span>{submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
              {!submitting && <ArrowRight size={16} />}
            </button>
          </form>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
              fontSize: '0.76rem',
              color: 'var(--text-muted)',
            }}
          >
            <ShieldCheck size={14} style={{ color: 'var(--primary)' }} />
            <span>Protected by 4-Digit PIN Vault &amp; 60s Auto-Lock</span>
          </div>
        </div>
      </section>

      <ForgotPasswordModal
        open={forgotOpen}
        initialIdentifier={email}
        onClose={() => setForgotOpen(false)}
        onResetComplete={(resetEmail) => {
          setEmail(resetEmail);
          setPassword('');
          setError('');
          setFailedAttempts(0);
        }}
      />
    </div>
  );
}
