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
    }, 650);
    return () => clearTimeout(timer);
  }, [loading, user, navigate]);

  return (
    <div className="splash-screen">
      <div>
        <div className="splash-logo">
          <Wallet size={38} />
        </div>
        <h1 style={{ margin: '0 0 8px', fontSize: '2rem', letterSpacing: '-0.02em' }}>CashCue</h1>
        <p style={{ margin: 0, opacity: 0.85, fontSize: '0.95rem' }}>
          Automatic Payment &amp; Bank Notification Tracker
        </p>
      </div>
    </div>
  );
}
