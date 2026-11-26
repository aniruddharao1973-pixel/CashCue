import React from 'react';

export function KpiSkeletonGrid() {
  return (
    <>
      <div className="bento-top">
        <div className="skeleton" style={{ height: 240, borderRadius: 24 }} />
        <div className="skeleton" style={{ height: 240, borderRadius: 20 }} />
      </div>
      <div className="bento-mid">
        <div className="skeleton" style={{ height: 320, borderRadius: 20 }} />
        <div className="skeleton" style={{ height: 320, borderRadius: 20 }} />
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
            <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 12 }} />
            <div style={{ flex: 1 }}>
              <div className="skeleton" style={{ width: '40%', height: 14, marginBottom: 7 }} />
              <div className="skeleton" style={{ width: '26%', height: 11 }} />
            </div>
          </div>
          <div className="skeleton" style={{ width: 92, height: 18 }} />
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
          <div className="skeleton" style={{ width: '100%', height: 132, marginBottom: 14, borderRadius: 16 }} />
          <div className="skeleton" style={{ width: '62%', height: 14, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: '84%', height: 12 }} />
        </div>
      ))}
    </div>
  );
}
