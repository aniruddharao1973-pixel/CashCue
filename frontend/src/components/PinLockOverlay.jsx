import React, { useCallback, useEffect, useState } from 'react';
import { Delete, ShieldCheck } from 'lucide-react';
import { settingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export default function PinLockOverlay() {
  const { isLocked, unlockApp, logout } = useAuth();
  const toast = useToast();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);

  const triggerShake = useCallback(() => {
    setShake(true);
    setTimeout(() => setShake(false), 380);
  }, []);

  const verifyCurrentPin = useCallback(
    async (candidate) => {
      if (candidate.length !== 4 || checking) return;
      setError('');
      setChecking(true);
      try {
        const res = await settingsApi.verifyPin(candidate);
        if (res.valid) {
          setPin('');
          unlockApp();
          toast.success('CashCue vault unlocked');
        } else {
          setError('Incorrect 4-digit PIN. Please try again.');
          setPin('');
          triggerShake();
        }
      } catch (err) {
        setError(err.response?.data?.error || 'Could not verify PIN');
        setPin('');
        triggerShake();
      } finally {
        setChecking(false);
      }
    },
    [checking, toast, triggerShake, unlockApp]
  );

  const handleNextPin = useCallback(
    (next) => {
      setError('');
      setPin(next);
      if (next.length === 4) {
        verifyCurrentPin(next);
      }
    },
    [verifyCurrentPin]
  );

  useEffect(() => {
    if (!isLocked) return;
    const onKeyDown = (e) => {
      if (checking) return;
      if (/^\d$/.test(e.key)) {
        if (pin.length < 4) handleNextPin(pin + e.key);
      } else if (e.key === 'Backspace') {
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && pin.length === 4) {
        verifyCurrentPin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocked, checking, pin, handleNextPin, verifyCurrentPin]);

  if (!isLocked) return null;

  return (
    <div className="modal-backdrop" style={{ zIndex: 120 }}>
      <div
        className={`modal-card ${shake ? 'shake' : ''}`}
        style={{ maxWidth: 390, textAlign: 'center', padding: '28px 24px' }}
      >
        <div
          style={{
            width: 66,
            height: 66,
            borderRadius: 20,
            background: 'linear-gradient(135deg, #10b981, #06b6d4)',
            color: '#032016',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 14px',
            boxShadow: '0 14px 32px rgba(16, 185, 129, 0.35)',
          }}
        >
          <ShieldCheck size={32} />
        </div>
        <h2 style={{ margin: '0 0 6px', fontWeight: 700 }}>CashCue Security Vault</h2>
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.86rem' }}>
          Enter your 4-digit Security PIN
        </p>

        <div className="pin-dots">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className={`pin-dot ${idx < pin.length ? 'filled' : ''}`} />
          ))}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="pin-keypad-grid">
          {DIGITS.map((d) => (
            <button
              key={d}
              type="button"
              className="pin-key"
              disabled={checking}
              onClick={() => {
                if (pin.length < 4) handleNextPin(pin + d);
              }}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            className="pin-key"
            style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}
            disabled={checking}
            onClick={() => {
              setError('');
              setPin('');
            }}
          >
            CLR
          </button>
          <button
            type="button"
            className="pin-key"
            disabled={checking}
            onClick={() => {
              if (pin.length < 4) handleNextPin(pin + '0');
            }}
          >
            0
          </button>
          <button
            type="button"
            className="pin-key"
            disabled={checking}
            onClick={() => setPin((prev) => prev.slice(0, -1))}
            aria-label="Delete digit"
          >
            <Delete size={20} />
          </button>
        </div>

        <button type="button" className="btn" style={{ width: '100%' }} onClick={logout}>
          Sign Out
        </button>
      </div>
    </div>
  );
}
