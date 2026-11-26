import React from 'react';
import { Wifi } from 'lucide-react';

export function getBankThemeClass(bankName) {
  const lower = String(bankName || '').toLowerCase();
  if (lower.includes('kotak')) return 'bank-kotak';
  if (lower.includes('hdfc')) return 'bank-hdfc';
  if (lower.includes('sbi') || lower.includes('state bank')) return 'bank-sbi';
  if (lower.includes('icici')) return 'bank-icici';
  if (lower.includes('axis')) return 'bank-axis';
  return 'bank-default';
}

export default function BankCardVisual({
  bank,
  compact = false,
  actions = null,
  onClick = null,
}) {
  const themeClass = getBankThemeClass(bank.bankName);

  return (
    <div
      className={`bank-card-pro ${themeClass} ${compact ? 'compact' : ''}`}
      onClick={onClick || undefined}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              fontSize: '0.68rem',
              fontWeight: 800,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              padding: '3px 9px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.16)',
            }}
          >
            {bank.accountType || 'Savings'}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: '0.7rem',
              fontWeight: 700,
              color: bank.trackingEnabled ? '#6ee7b7' : 'rgba(255,255,255,0.65)',
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: bank.trackingEnabled ? '#34d399' : '#94a3b8',
                boxShadow: bank.trackingEnabled ? '0 0 8px #34d399' : 'none',
              }}
            />
            {bank.trackingEnabled ? 'SYNC ON' : 'PAUSED'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {actions}
          {!actions && (
            <Wifi
              size={16}
              style={{ transform: 'rotate(90deg)', opacity: 0.72 }}
            />
          )}
        </div>
      </div>

      <div>
        {!compact && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <svg width="36" height="26" viewBox="0 0 36 26" fill="none" aria-hidden="true">
              <rect
                x="0.75"
                y="0.75"
                width="34.5"
                height="24.5"
                rx="5.25"
                fill="url(#chipGold)"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="1.2"
              />
              <path d="M12 1V25M24 1V25M1 9H12M24 9H35M1 17H12M24 17H35" stroke="rgba(15,23,42,0.35)" strokeWidth="1" />
              <defs>
                <linearGradient id="chipGold" x1="0" y1="0" x2="36" y2="26" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#fde68a" />
                  <stop offset="1" stopColor="#d97706" />
                </linearGradient>
              </defs>
            </svg>
            <Wifi size={18} style={{ transform: 'rotate(90deg)', opacity: 0.68 }} />
          </div>
        )}

        <div
          className="display-font"
          style={{
            fontWeight: 700,
            fontSize: compact ? '0.96rem' : '1.16rem',
            letterSpacing: '-0.02em',
          }}
        >
          {bank.bankName}
        </div>
        <div
          className="mono"
          style={{
            fontSize: compact ? '0.82rem' : '0.96rem',
            opacity: 0.88,
            marginTop: 2,
            letterSpacing: '0.06em',
          }}
        >
          {bank.accountNumberMasked || 'XXXX0000'}
        </div>
      </div>
    </div>
  );
}
