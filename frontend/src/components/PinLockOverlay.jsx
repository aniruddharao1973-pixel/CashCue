import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { settingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function PinLockOverlay() {
  const { isLocked, unlockApp, logout } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  if (!isLocked) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    try {
      const res = await settingsApi.verifyPin(pin);
      if (res.valid) {
        setPin('');
        unlockApp();
      } else {
        setError('Incorrect PIN. Please try again.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not verify PIN');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 100 }}>
      <div className="modal-card" style={{ maxWidth: 380, textAlign: 'center' }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 12px',
          }}
        >
          <Lock size={26} />
        </div>
        <h2 style={{ margin: '0 0 6px' }}>CashCue Locked</h2>
        <p style={{ margin: '0 0 18px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Enter your App PIN to unlock your financial records.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              className="input"
              placeholder="Enter 4-6 digit PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              style={{ textAlign: 'center', fontSize: '1.2rem', letterSpacing: '0.35em' }}
              autoFocus
              required
            />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn" style={{ flex: 1 }} onClick={logout}>
              Sign Out
            </button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={checking}>
              {checking ? 'Verifying...' : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
