import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { settingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function PinLockOverlay() {
  const { isLocked, unlockApp, logout } = useAuth();
  const toast = useToast();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);

  if (!isLocked) return null;

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 380);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    try {
      const res = await settingsApi.verifyPin(pin);
      if (res.valid) {
        setPin('');
        unlockApp();
        toast.success('CashCue unlocked');
      } else {
        setError('Incorrect PIN. Please try again.');
        setPin('');
        triggerShake();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not verify PIN');
      triggerShake();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 100 }}>
      <div className={`modal-card ${shake ? 'shake' : ''}`} style={{ maxWidth: 400, textAlign: 'center' }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 18,
            background: 'linear-gradient(135deg, var(--primary), #0ea5e9)',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 14px',
            boxShadow: '0 12px 28px var(--primary-glow)',
          }}
        >
          <ShieldCheck size={30} />
        </div>
        <h2 style={{ margin: '0 0 6px', fontWeight: 800 }}>CashCue Locked</h2>
        <p style={{ margin: '0 0 12px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Enter your 4–6 digit App PIN to continue
        </p>

        <div className="pin-dots">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className={`pin-dot ${idx < pin.length ? 'filled' : ''}`} />
          ))}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              className="input mono"
              placeholder="••••"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              style={{ textAlign: 'center', fontSize: '1.3rem', letterSpacing: '0.4em' }}
              autoFocus
              required
            />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn" style={{ flex: 1 }} onClick={logout}>
              Sign Out
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={checking || pin.length < 4}
            >
              {checking ? 'Verifying...' : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
