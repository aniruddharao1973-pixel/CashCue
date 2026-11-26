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
    }, 620);
    return () => clearTimeout(timer);
  }, [loading, user, navigate]);

  return (
    <div className="splash-screen">
      <div style={{ width: 290 }}>
        <div className="splash-radar-wrap">
          <div className="splash-ring" />
          <div className="splash-ring delay" />
          <div className="splash-logo">
            <Wallet size={38} strokeWidth={2.3} />
          </div>
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: '2.2rem', fontWeight: 700, letterSpacing: '-0.04em' }}>
          CashCue
        </h1>
        <p style={{ margin: '0 0 24px', color: 'rgba(244, 246, 250, 0.72)', fontSize: '0.9rem' }}>
          Real-Time Payment &amp; Notification Ledger
        </p>
        <div
          style={{
            height: 4,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.12)',
            overflow: 'hidden',
          }}
        >
          <div
            className="skeleton"
            style={{
              height: '100%',
              width: '100%',
              background: 'linear-gradient(90deg, transparent, #10b981, #06b6d4, transparent)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
