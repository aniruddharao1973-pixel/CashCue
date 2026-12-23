import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';

const SLIDES = [
  { key: 'intro', label: 'Monthly Pulse', bg: 'linear-gradient(150deg, #061310 0%, #0b2620 55%, #07111a 100%)' },
  { key: 'top', label: 'Top Category & Spot', bg: 'linear-gradient(150deg, #0d1326 0%, #112a36 55%, #08181f 100%)' },
  { key: 'habits', label: 'Habits & Leaks', bg: 'linear-gradient(150deg, #1b0d17 0%, #2d1221 55%, #120b18 100%)' },
  { key: 'persona', label: 'Money Persona', bg: 'linear-gradient(150deg, #091815 0%, #0f2f25 55%, #07131d 100%)' },
  { key: 'card', label: 'Recap Poster', bg: 'linear-gradient(150deg, #070b12 0%, #0b2321 52%, #0c1729 100%)' },
];

export default function FinanceWrappedModal({ open, onClose, wrapped, currency = 'INR' }) {
  const toast = useToast();
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!open) {
      setIdx(0);
      setPaused(false);
      return undefined;
    }
    if (paused) return undefined;
    const timer = setInterval(() => {
      setIdx((prev) => (prev < SLIDES.length - 1 ? prev + 1 : 0));
    }, 6500);
    return () => clearInterval(timer);
  }, [open, paused]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIdx((p) => Math.min(SLIDES.length - 1, p + 1));
      if (e.key === 'ArrowLeft') setIdx((p) => Math.max(0, p - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !wrapped) return null;

  const slide = SLIDES[idx];
  const persona = wrapped.persona || {
    title: 'Balanced Flow',
    emoji: '💎',
    tagline: 'Consistent control across your accounts.',
  };

  const handleCopyRecap = () => {
    const text = [
      `CashCue Wrapped — ${wrapped.monthLabel}`,
      `Persona: ${persona.emoji} ${persona.title}`,
      `Inflow: ${formatCurrency(wrapped.totalIncome, currency)}`,
      `Outflow: ${formatCurrency(wrapped.totalExpense, currency)}`,
      `Net Savings: ${formatCurrency(wrapped.netSavings, currency)} (${wrapped.savingsRate}%)`,
      wrapped.topCategory ? `Top Category: ${wrapped.topCategory.name} (${formatCurrency(wrapped.topCategory.amount, currency)})` : '',
      `Auto-Tracked: ${wrapped.autoTrackedPct}% across ${wrapped.transactionCount} transactions`,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(text);
    toast.success('Wrapped recap copied to clipboard');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="wrapped-stage"
        style={{ background: slide.bg }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wrapped-progress-row">
          {SLIDES.map((s, i) => (
            <button
              key={s.key}
              type="button"
              className="wrapped-progress-seg"
              onClick={() => setIdx(i)}
              aria-label={`Slide ${i + 1}: ${s.label}`}
            >
              <div
                className={`wrapped-progress-fill ${
                  i < idx ? 'done' : i === idx && !paused ? 'active' : ''
                }`}
              />
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 20,
          }}
        >
          <span
            className="badge"
            style={{
              background: 'rgba(16, 185, 129, 0.2)',
              color: '#6ee7b7',
              border: '1px solid rgba(16, 185, 129, 0.3)',
            }}
          >
            <Sparkles size={13} />
            <span>CASHCUE WRAPPED • {wrapped.monthLabel.toUpperCase()}</span>
          </span>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm btn-ghost-dark"
              onClick={() => setPaused((v) => !v)}
              title={paused ? 'Resume' : 'Pause'}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost-dark"
              onClick={onClose}
              aria-label="Close wrapped"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="wrapped-body animate-in" key={slide.key}>
          {slide.key === 'intro' && (
            <div>
              <div style={{ fontSize: '0.88rem', opacity: 0.72, fontWeight: 600 }}>
                THIS MONTH IN NUMBERS
              </div>
              <h2 className="wrapped-hero-title">
                {wrapped.transactionCount} tracked moves across your ledger.
              </h2>
              <div className="wrapped-stat-grid">
                <div className="wrapped-stat-box">
                  <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Money Received</div>
                  <div className="display-font tabular" style={{ fontSize: '1.45rem', fontWeight: 700, color: '#6ee7b7' }}>
                    +{formatCurrency(wrapped.totalIncome, currency)}
                  </div>
                </div>
                <div className="wrapped-stat-box">
                  <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Money Spent</div>
                  <div className="display-font tabular" style={{ fontSize: '1.45rem', fontWeight: 700, color: '#fda4af' }}>
                    -{formatCurrency(wrapped.totalExpense, currency)}
                  </div>
                </div>
                <div className="wrapped-stat-box" style={{ gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Net Monthly Position</div>
                  <div className="display-font tabular" style={{ fontSize: '1.7rem', fontWeight: 700, color: '#38bdf8' }}>
                    {formatCurrency(wrapped.netSavings, currency)} ({wrapped.savingsRate}% savings rate)
                  </div>
                </div>
              </div>
            </div>
          )}

          {slide.key === 'top' && (
            <div>
              <div style={{ fontSize: '0.88rem', opacity: 0.72, fontWeight: 600 }}>
                WHERE YOUR RUPEES WENT
              </div>
              <h2 className="wrapped-hero-title">
                {wrapped.topCategory
                  ? `${wrapped.topCategory.name} led your month.`
                  : 'Waiting for your first spend.'}
              </h2>

              {wrapped.topCategories?.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
                  {wrapped.topCategories.map((c, i) => (
                    <div key={c.name} className="wrapped-stat-box" style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontWeight: 700 }}>
                          #{i + 1} {c.name}
                        </span>
                        <span className="tabular" style={{ fontWeight: 700 }}>
                          {formatCurrency(c.amount, currency)} ({c.percentage}%)
                        </span>
                      </div>
                      <div className="progress-track" style={{ background: 'rgba(255,255,255,0.12)' }}>
                        <div className="progress-fill" style={{ width: `${c.percentage}%`, background: c.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {wrapped.topMerchant && (
                <div style={{ marginTop: 14, fontSize: '0.88rem', opacity: 0.88 }}>
                  Favorite spot: <strong>{wrapped.topMerchant.name}</strong> ({wrapped.topMerchant.count} txns)
                </div>
              )}
            </div>
          )}

          {slide.key === 'habits' && (
            <div>
              <div style={{ fontSize: '0.88rem', opacity: 0.72, fontWeight: 600 }}>
                SPENDING RHYTHM &amp; LEAKS
              </div>
              <h2 className="wrapped-hero-title">
                {wrapped.peakDayOfWeek
                  ? `${wrapped.peakDayOfWeek.day}s were your busiest spend day.`
                  : 'Auto-capture kept your ledger effortless.'}
              </h2>

              <div className="wrapped-stat-grid">
                <div className="wrapped-stat-box">
                  <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Auto-Captured Alerts</div>
                  <div className="display-font" style={{ fontSize: '1.65rem', fontWeight: 700, color: '#22d3ee' }}>
                    {wrapped.autoTrackedPct}%
                  </div>
                </div>
                <div className="wrapped-stat-box">
                  <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Avg Transaction Size</div>
                  <div className="display-font tabular" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                    {formatCurrency(wrapped.avgTransactionAmount, currency)}
                  </div>
                </div>
                {wrapped.biggestSpend && (
                  <div className="wrapped-stat-box" style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Single Biggest Outflow</div>
                    <div style={{ fontWeight: 700, fontSize: '1.08rem', marginTop: 2 }}>
                      {wrapped.biggestSpend.counterparty} •{' '}
                      <span style={{ color: '#fda4af' }}>
                        {formatCurrency(wrapped.biggestSpend.amount, currency)}
                      </span>
                    </div>
                  </div>
                )}
                <div className="wrapped-stat-box" style={{ gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Estimated Monthly Money Leaks</div>
                  <div className="display-font tabular" style={{ fontSize: '1.35rem', fontWeight: 700, color: '#fbbf24' }}>
                    {formatCurrency(wrapped.moneyLeakMonthly, currency)} / mo
                  </div>
                </div>
              </div>
            </div>
          )}

          {slide.key === 'persona' && (
            <div style={{ textAlign: 'center', padding: '14px 0' }}>
              <div style={{ fontSize: '4.2rem', lineHeight: 1.1, marginBottom: 14 }}>
                {persona.emoji}
              </div>
              <div style={{ fontSize: '0.84rem', letterSpacing: '0.1em', opacity: 0.72, fontWeight: 700 }}>
                YOUR FINANCIAL PERSONA
              </div>
              <h2 className="wrapped-hero-title" style={{ textAlign: 'center', marginTop: 8 }}>
                {persona.title}
              </h2>
              <p style={{ maxWidth: 400, margin: '12px auto 0', fontSize: '0.96rem', opacity: 0.85 }}>
                {persona.tagline}
              </p>
            </div>
          )}

          {slide.key === 'card' && (
            <div>
              <div
                style={{
                  borderRadius: 20,
                  padding: 20,
                  background: 'rgba(255,255,255,0.07)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <span style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                    {persona.emoji} {persona.title}
                  </span>
                  <span className="mono" style={{ fontSize: '0.78rem', opacity: 0.75 }}>
                    {wrapped.monthLabel}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Inflow</div>
                    <div className="tabular" style={{ fontWeight: 700, color: '#6ee7b7' }}>
                      {formatCurrency(wrapped.totalIncome, currency)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Outflow</div>
                    <div className="tabular" style={{ fontWeight: 700, color: '#fda4af' }}>
                      {formatCurrency(wrapped.totalExpense, currency)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Top Category</div>
                    <div style={{ fontWeight: 700 }}>{wrapped.topCategory?.name || '-'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Auto-Sync Share</div>
                    <div style={{ fontWeight: 700, color: '#22d3ee' }}>{wrapped.autoTrackedPct}%</div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%', marginTop: 16 }}
                onClick={handleCopyRecap}
              >
                <Copy size={15} />
                <span>Copy Shareable Recap</span>
              </button>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 22,
          }}
        >
          <button
            type="button"
            className="btn btn-sm btn-ghost-dark"
            disabled={idx === 0}
            onClick={() => setIdx((p) => Math.max(0, p - 1))}
          >
            <ChevronLeft size={15} />
            <span>Prev</span>
          </button>
          <span className="mono" style={{ fontSize: '0.78rem', opacity: 0.72 }}>
            {idx + 1} / {SLIDES.length}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => (idx < SLIDES.length - 1 ? setIdx((p) => p + 1) : onClose())}
          >
            <span>{idx < SLIDES.length - 1 ? 'Next' : 'Finish'}</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
