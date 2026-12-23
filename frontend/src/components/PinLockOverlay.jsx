import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Delete, KeyRound, ShieldCheck } from 'lucide-react';
import { settingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AvatarBadge from './AvatarBadge';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export default function PinLockOverlay() {
  const { user, isLocked, needsPinSetup, lockReason, autoLockSeconds, unlockApp, updateUserState, logout } =
    useAuth();
  const toast = useToast();
  const [pin, setPin] = useState('');
  const [setupStage, setSetupStage] = useState('create'); // 'create' | 'confirm'
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);

  const visible = Boolean(user && (isLocked || needsPinSetup));

  useEffect(() => {
    if (visible) {
      setPin('');
      setSetupStage('create');
      setFirstPin('');
      setError('');
    }
  }, [visible, needsPinSetup, isLocked]);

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
          const left =
            typeof res.attemptsRemaining === 'number'
              ? ` (${res.attemptsRemaining} attempt${res.attemptsRemaining === 1 ? '' : 's'} left)`
              : '';
          setError(`Incorrect 4-digit PIN.${left}`);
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

  const handleSetupPinStep = useCallback(
    async (candidate) => {
      if (candidate.length !== 4 || checking) return;
      if (setupStage === 'create') {
        setFirstPin(candidate);
        setPin('');
        setSetupStage('confirm');
        setError('');
        return;
      }
      if (candidate !== firstPin) {
        setError('PINs did not match. Let us set your 4-digit PIN again.');
        setPin('');
        setFirstPin('');
        setSetupStage('create');
        triggerShake();
        return;
      }
      setChecking(true);
      setError('');
      try {
        const res = await settingsApi.updatePin({ enabled: true, pin: candidate });
        updateUserState(res.settings);
        setPin('');
        setFirstPin('');
        setSetupStage('create');
        unlockApp();
        toast.success('4-Digit Security PIN set! Use this PIN to unlock next time.');
      } catch (err) {
        setError(err.response?.data?.error || 'Could not save Security PIN');
        setPin('');
        triggerShake();
      } finally {
        setChecking(false);
      }
    },
    [checking, setupStage, firstPin, triggerShake, updateUserState, unlockApp, toast]
  );

  const handleNextPin = useCallback(
    (next) => {
      setError('');
      setPin(next);
      if (next.length === 4) {
        if (needsPinSetup) {
          handleSetupPinStep(next);
        } else {
          verifyCurrentPin(next);
        }
      }
    },
    [needsPinSetup, handleSetupPinStep, verifyCurrentPin]
  );

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e) => {
      if (checking) return;
      if (/^\d$/.test(e.key)) {
        if (pin.length < 4) handleNextPin(pin + e.key);
      } else if (e.key === 'Backspace') {
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && pin.length === 4) {
        if (needsPinSetup) handleSetupPinStep(pin);
        else verifyCurrentPin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, checking, pin, needsPinSetup, handleNextPin, handleSetupPinStep, verifyCurrentPin]);

  if (!visible) return null;

  const firstName = user?.fullName?.split(' ')[0] || 'Tracker';

  return (
    <div className="modal-backdrop" style={{ zIndex: 120 }}>
      <div
        className={`modal-card ${shake ? 'shake' : ''}`}
        style={{ maxWidth: 410, textAlign: 'center', padding: '28px 24px' }}
      >
        {needsPinSetup ? (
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
            <KeyRound size={30} />
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 12 }}>
            <AvatarBadge
              name={user?.fullName || user?.email || 'CC'}
              photo={user?.profilePhoto || ''}
              circle
              size={68}
            />
            {lockReason === 'inactivity' && (
              <span className="badge badge-cyan" style={{ marginTop: 10 }}>
                <Clock size={12} />
                <span>Auto-locked after {autoLockSeconds}s inactivity</span>
              </span>
            )}
          </div>
        )}

        <h2 style={{ margin: '0 0 6px', fontWeight: 700 }}>
          {needsPinSetup
            ? setupStage === 'create'
              ? 'Create Your 4-Digit Vault PIN'
              : 'Confirm Your 4-Digit PIN'
            : lockReason === 'inactivity'
              ? 'Session Auto-Locked'
              : `Welcome back, ${firstName}`}
        </h2>
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.86rem' }}>
          {needsPinSetup
            ? setupStage === 'create'
              ? 'Add a 4-digit PIN once — next time just enter this PIN to access your ledger.'
              : 'Re-enter the same 4 digits to lock in your CashCue vault'
            : 'Enter your 4-digit Security PIN to unlock financial data'}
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
          <ShieldCheck size={15} />
          <span>{needsPinSetup ? 'Cancel & Sign Out' : 'Switch Account / Use Email & Password'}</span>
        </button>
      </div>
    </div>
  );
}
