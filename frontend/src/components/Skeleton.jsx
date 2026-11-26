import React from 'react';

export function KpiSkeletonGrid() {
  return (
    <>
      <div className="skeleton" style={{ height: 150, borderRadius: 20, marginBottom: 20 }} />
      <div className="kpi-grid">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div className="card" key={idx}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="skeleton" style={{ width: '48%', height: 14 }} />
              <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 10 }} />
            </div>
            <div className="skeleton" style={{ width: '68%', height: 28, marginTop: 14 }} />
          </div>
        ))}
      </div>
    </>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            padding: '10px 0',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
            <div className="skeleton" style={{ width: 38, height: 38, borderRadius: 11 }} />
            <div style={{ flex: 1 }}>
              <div className="skeleton" style={{ width: '42%', height: 14, marginBottom: 6 }} />
              <div className="skeleton" style={{ width: '28%', height: 11 }} />
            </div>
          </div>
          <div className="skeleton" style={{ width: 88, height: 18 }} />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div className="card" key={idx}>
          <div className="skeleton" style={{ width: '100%', height: 90, marginBottom: 14 }} />
          <div className="skeleton" style={{ width: '60%', height: 14, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: '80%', height: 12 }} />
        </div>
      ))}
    </div>
  );
}
