import React from 'react';

const PALETTE = [
  ['rgba(79, 70, 229, 0.14)', '#4f46e5'],
  ['rgba(14, 165, 233, 0.14)', '#0284c7'],
  ['rgba(168, 85, 247, 0.14)', '#9333ea'],
  ['rgba(249, 115, 22, 0.14)', '#ea580c'],
  ['rgba(20, 184, 166, 0.14)', '#0d9488'],
  ['rgba(236, 72, 153, 0.14)', '#db2777'],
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

export default function AvatarBadge({ name, type = null }) {
  const initials = getInitials(name);
  let hash = 0;
  for (let i = 0; i < String(name || '').length; i++) {
    hash = (hash * 31 + String(name).charCodeAt(i)) % PALETTE.length;
  }

  let [bg, fg] = PALETTE[Math.abs(hash) % PALETTE.length];
  if (type === 'credit') {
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
