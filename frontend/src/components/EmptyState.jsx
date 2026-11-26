import React from 'react';

export default function EmptyState({ icon: Icon, title, subtitle, action = null }) {
  return (
    <div style={{ textAlign: 'center', padding: '40px 18px' }}>
      {Icon && (
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 14px',
          }}
        >
          <Icon size={26} />
        </div>
      )}
      <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', fontWeight: 700 }}>{title}</h3>
      <p style={{ margin: '0 auto 16px', maxWidth: 360, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
        {subtitle}
      </p>
      {action}
    </div>
  );
}
