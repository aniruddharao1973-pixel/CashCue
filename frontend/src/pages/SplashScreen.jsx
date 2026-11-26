import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function SplashScreen() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      navigate(user ? '/dashboard' : '/auth', { replace: true });
    }, 600);
    return () => clearTimeout(timer);
  }, [loading, user, navigate]);

  return (
    <div className="splash-screen">
      <div style={{ width: 260 }}>
        <div className="splash-logo">
          <Wallet size={40} />
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: '2.1rem', fontWeight: 800, letterSpacing: '-0.03em' }}>
          CashCue
        </h1>
        <p style={{ margin: '0 0 22px', opacity: 0.78, fontSize: '0.92rem' }}>
          Smart Payment &amp; Notification Tracker
        </p>
        <div
          style={{
            height: 4,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.14)',
            overflow: 'hidden',
          }}
        >
          <div
            className="skeleton"
            style={{
              height: '100%',
              width: '100%',
              background: 'linear-gradient(90deg, transparent, #60a5fa, #34d399, transparent)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
