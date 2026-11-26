import React from 'react';

export default function EmptyState({ icon: Icon, title, subtitle, action = null }) {
  return (
    <div style={{ textAlign: 'center', padding: '44px 18px' }}>
      {Icon && (
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: 18,
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 14px',
            border: '1px solid var(--border)',
          }}
        >
          <Icon size={26} />
        </div>
      )}
      <h3 style={{ margin: '0 0 6px', fontSize: '1.08rem', fontWeight: 700 }}>{title}</h3>
      <p style={{ margin: '0 auto 18px', maxWidth: 380, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
        {subtitle}
      </p>
      {action}
    </div>
  );
}
