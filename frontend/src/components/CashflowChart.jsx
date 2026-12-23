import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../utils/format';

function compactAxisInr(value) {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  if (abs >= 10000000) return `₹${(num / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
  return `₹${Math.round(num)}`;
}

function GlassChartTooltip({ active, payload, label, currency }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload || {};
  const income = Number(row.income || 0);
  const expense = Number(row.expense || 0);
  const net = income - expense;

  return (
    <div className="cc-chart-tooltip">
      <div style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: 8 }}>{label}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.8rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 18 }}>
          <span style={{ color: '#10b981', fontWeight: 600 }}>● Inflow</span>
          <strong className="tabular text-credit">+{formatCurrency(income, currency)}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 18 }}>
          <span style={{ color: '#fb7185', fontWeight: 600 }}>● Outflow</span>
          <strong className="tabular text-debit">-{formatCurrency(expense, currency)}</strong>
        </div>
        <div
          style={{
            borderTop: '1px solid var(--border)',
            paddingTop: 5,
            marginTop: 2,
            display: 'flex',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Net Delta</span>
          <strong
            className="tabular"
            style={{ color: net >= 0 ? 'var(--credit)' : 'var(--debit)' }}
          >
            {net >= 0 ? '+' : ''}
            {formatCurrency(net, currency)}
          </strong>
        </div>
      </div>
    </div>
  );
}

export default function CashflowChart({
  data = [],
  xKey = 'label',
  currency = 'INR',
  title = 'Cashflow Velocity',
  subtitle = 'Inflow vs Outflow trajectory',
  height = 300,
  defaultMode = 'area',
}) {
  const [mode, setMode] = useState(defaultMode); // area | bar | net

  const enriched = useMemo(
    () =>
      data.map((d) => ({
        ...d,
        income: Number(d.income || 0),
        expense: Number(d.expense || 0),
        net: Number(d.income || 0) - Number(d.expense || 0),
      })),
    [data]
  );

  const totals = useMemo(() => {
    const inc = enriched.reduce((s, d) => s + d.income, 0);
    const exp = enriched.reduce((s, d) => s + d.expense, 0);
    return { inc, exp, net: inc - exp };
  }, [enriched]);

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <h3 style={{ margin: 0 }}>{title}</h3>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{subtitle}</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge-credit tabular">
              In: {formatCurrency(totals.inc, currency)}
            </span>
            <span className="badge badge-debit tabular">
              Out: {formatCurrency(totals.exp, currency)}
            </span>
          </div>

          <div className="tabs">
            {[
              { k: 'area', l: 'Area' },
              { k: 'bar', l: 'Bar' },
              { k: 'net', l: 'Net Flow' },
            ].map((item) => (
              <button
                key={item.k}
                type="button"
                className={`tab-btn ${mode === item.k ? 'active' : ''}`}
                onClick={() => setMode(item.k)}
              >
                {item.l}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <ComposedChart data={enriched} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
            <defs>
              <linearGradient id="ccInflowGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.42} />
                <stop offset="65%" stopColor="#10b981" stopOpacity={0.1} />
                <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="ccOutflowGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb7185" stopOpacity={0.38} />
                <stop offset="65%" stopColor="#fb7185" stopOpacity={0.09} />
                <stop offset="100%" stopColor="#fb7185" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="ccNetGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.36} />
                <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="4 4" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey={xKey}
              stroke="var(--text-muted)"
              fontSize={12}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              stroke="var(--text-muted)"
              fontSize={11}
              axisLine={false}
              tickLine={false}
              tickFormatter={compactAxisInr}
              width={56}
            />
            <Tooltip content={<GlassChartTooltip currency={currency} />} />

            {mode === 'area' && (
              <>
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Income"
                  stroke="#10b981"
                  strokeWidth={2.8}
                  fill="url(#ccInflowGrad)"
                  dot={{ r: 3.5, strokeWidth: 2, fill: '#0e1420', stroke: '#10b981' }}
                  activeDot={{ r: 6, strokeWidth: 2, fill: '#10b981', stroke: '#ffffff' }}
                  animationDuration={750}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Expense"
                  stroke="#fb7185"
                  strokeWidth={2.8}
                  fill="url(#ccOutflowGrad)"
                  dot={{ r: 3.5, strokeWidth: 2, fill: '#0e1420', stroke: '#fb7185' }}
                  activeDot={{ r: 6, strokeWidth: 2, fill: '#fb7185', stroke: '#ffffff' }}
                  animationDuration={750}
                />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="Net Flow"
                  stroke="#06b6d4"
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                  dot={false}
                />
              </>
            )}

            {mode === 'bar' && (
              <>
                <Bar
                  dataKey="income"
                  name="Income"
                  fill="#10b981"
                  radius={[7, 7, 0, 0]}
                  barSize={18}
                  animationDuration={650}
                />
                <Bar
                  dataKey="expense"
                  name="Expense"
                  fill="#fb7185"
                  radius={[7, 7, 0, 0]}
                  barSize={18}
                  animationDuration={650}
                />
              </>
            )}

            {mode === 'net' && (
              <Area
                type="monotone"
                dataKey="net"
                name="Net Delta"
                stroke="#06b6d4"
                strokeWidth={3}
                fill="url(#ccNetGrad)"
                dot={{ r: 4, strokeWidth: 2, fill: '#0e1420', stroke: '#06b6d4' }}
                activeDot={{ r: 7, strokeWidth: 2, fill: '#06b6d4', stroke: '#ffffff' }}
                animationDuration={750}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
