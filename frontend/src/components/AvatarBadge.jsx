import React from 'react';

const PALETTE = [
  ['rgba(16, 185, 129, 0.14)', '#10b981'],
  ['rgba(6, 182, 212, 0.14)', '#06b6d4'],
  ['rgba(168, 85, 247, 0.14)', '#a855f7'],
  ['rgba(249, 115, 22, 0.14)', '#f97316'],
  ['rgba(236, 72, 153, 0.14)', '#ec4899'],
];

function getInitials(label) {
  const words = String(label || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'CC';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export default function AvatarBadge({ name, type = null, color = null }) {
  const initials = getInitials(name);
  let hash = 0;
  for (let i = 0; i < String(name || '').length; i++) {
    hash = (hash * 31 + String(name).charCodeAt(i)) % PALETTE.length;
  }

  let [bg, fg] = PALETTE[Math.abs(hash) % PALETTE.length];
  if (color) {
    bg = `${color}22`;
    fg = color;
  } else if (type === 'credit') {
    bg = 'var(--credit-soft)';
    fg = 'var(--credit)';
  } else if (type === 'debit') {
    bg = 'var(--debit-soft)';
    fg = 'var(--debit)';
  }

  return (
    <div className="avatar-badge" style={{ background: bg, color: fg }}>
      {initials}
    </div>
  );
}
