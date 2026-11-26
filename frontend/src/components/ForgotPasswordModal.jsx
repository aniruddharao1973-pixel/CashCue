import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { authApi } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function ForgotPasswordModal({
  open,
  initialIdentifier = '',
  onClose,
  onResetComplete,
}) {
  const toast = useToast();
  const [step, setStep] = useState(1); // 1: identifier, 2: otp, 3: new password
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [maskedTarget, setMaskedTarget] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resetToken, setResetToken] = useState('');
  const [resolvedEmail, setResolvedEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputRefs = useRef([]);

  useEffect(() => {
    if (open) {
      setStep(1);
      setIdentifier(initialIdentifier || '');
      setMaskedTarget('');
      setDemoOtp('');
      setOtpDigits(['', '', '', '', '', '']);
      setResetToken('');
      setResolvedEmail('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
    }
  }, [open, initialIdentifier]);

  if (!open) return null;

  const otpCode = otpDigits.join('');

  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    if (!identifier.trim()) {
      setError('Enter your registered email or phone number');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await authApi.requestPasswordReset(identifier.trim());
      setMaskedTarget(res.maskedTarget || identifier.trim());
      setDemoOtp(res.demoOtp || '');
      setOtpDigits(['', '', '', '', '', '']);
      setStep(2);
      toast.success('6-digit verification OTP is ready');
      setTimeout(() => inputRefs.current[0]?.focus(), 80);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not generate recovery OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((c, idx) => {
        next[idx] = c;
      });
      setOtpDigits(next);
      inputRefs.current[Math.min(5, chars.length)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setError('Please enter the complete 6-digit OTP');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await authApi.verifyResetOtp(identifier.trim(), otpCode);
      setResetToken(res.resetToken);
      setResolvedEmail(res.email || identifier.trim());
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Both passwords must match');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await authApi.resetPassword({
        resetToken,
        newPassword,
        confirmPassword,
      });
      toast.success('Password updated! Sign in with your new password.');
      onResetComplete?.(res.email || resolvedEmail || identifier.trim());
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 130 }} onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 460, padding: '24px 26px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              {step === 1 ? <Mail size={18} /> : step === 2 ? <ShieldCheck size={18} /> : <KeyRound size={18} />}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.12rem' }}>
                {step === 1
                  ? 'Rescue Your Vault'
                  : step === 2
                    ? 'Enter 6-Digit OTP'
                    : 'Set New Password'}
              </h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Step {step} of 3 • Account Recovery
              </div>
            </div>
          </div>
          <button type="button" className="cc-icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Step Indicator */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 18 }}>
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              style={{
                height: 4,
                borderRadius: 999,
                background: idx <= step ? 'var(--primary)' : 'var(--border)',
                transition: 'background 0.25s ease',
              }}
            />
          ))}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {step === 1 && (
          <form onSubmit={handleRequestOtp}>
            <p style={{ margin: '0 0 14px', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Brain freeze happens to the best of us! Pop in your registered <strong>email address</strong> or{' '}
              <strong>phone number</strong> and we&apos;ll send a 6-digit recovery OTP.
            </p>
            <div className="field">
              <label>Email Address or Phone Number</label>
              <input
                className="input"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or 9876543210"
                autoFocus
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp}>
            <p style={{ margin: '0 0 12px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Enter the 6-digit verification code sent for <strong>{maskedTarget}</strong>.
            </p>

            {demoOtp && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'var(--primary-soft)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  marginBottom: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={15} style={{ color: 'var(--primary)' }} />
                  <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                    Verification OTP:{' '}
                    <strong className="mono" style={{ fontSize: '0.96rem', letterSpacing: '0.12em' }}>
                      {demoOtp}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setOtpDigits(demoOtp.split(''));
                    navigator.clipboard?.writeText(demoOtp).catch(() => {});
                  }}
                >
                  <Copy size={12} />
                  <span>Auto-fill</span>
                </button>
              </div>
            )}

            <div className="otp-box-row">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="otp-box mono"
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  aria-label={`OTP digit ${idx + 1}`}
                />
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button
                type="button"
                className="btn"
                onClick={() => handleRequestOtp()}
                disabled={loading}
              >
                <RefreshCw size={14} />
                <span>Resend</span>
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={loading || otpCode.length !== 6}
              >
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleResetPassword}>
            <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} />
              <span>OTP verified for {resolvedEmail || maskedTarget}!</span>
            </div>

            <div className="field">
              <label>New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNew ? 'text' : 'password'}
                  className="input"
                  style={{ paddingRight: 42 }}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min 6 chars)"
                  minLength={6}
                  autoFocus
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="field">
              <label>Confirm New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirm ? 'text' : 'password'}
                  className="input"
                  style={{ paddingRight: 42 }}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-type new password"
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {confirmPassword && (
                <div
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: newPassword === confirmPassword ? 'var(--credit)' : 'var(--debit)',
                  }}
                >
                  {newPassword === confirmPassword ? 'Passwords match' : 'Passwords do not match yet'}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={loading || newPassword.length < 6 || newPassword !== confirmPassword}
            >
              {loading ? 'Updating Password...' : 'Save New Password & Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
