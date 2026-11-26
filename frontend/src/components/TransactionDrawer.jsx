import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  Copy,
  Edit2,
  ExternalLink,
  Trash2,
  X,
} from 'lucide-react';
import { transactionApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';

export default function TransactionDrawer({
  tx,
  categories = [],
  currency = 'INR',
  onClose,
  onUpdated,
  onEdit,
  onDeleted,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [updatingCat, setUpdatingCat] = useState(false);

  if (!tx) return null;

  const isCredit = tx.type === 'credit';

  const handleCategoryChange = async (catId) => {
    if (updatingCat) return;
    setUpdatingCat(true);
    try {
      const res = await transactionApi.update(tx.id, { categoryId: catId });
      toast.success(`Category updated to ${res.transaction.categoryName}`);
      if (onUpdated) onUpdated(res.transaction);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not update category');
    } finally {
      setUpdatingCat(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this transaction permanently?')) return;
    try {
      await transactionApi.remove(tx.id);
      toast.success('Transaction deleted');
      if (onDeleted) onDeleted(tx.id);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not delete transaction');
    }
  };

  const copyUtr = () => {
    if (!tx.upiReference) return;
    navigator.clipboard?.writeText(tx.upiReference);
    toast.success('UPI Reference copied');
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '22px 24px',
            background: isCredit
              ? 'linear-gradient(135deg, #064e3b, #059669)'
              : 'linear-gradient(135deg, #881337, #e11d48)',
            color: '#fff',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span
              className="badge"
              style={{
                background: 'rgba(255,255,255,0.18)',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              {isCredit ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
              <span>{isCredit ? 'CREDIT • RECEIVED' : 'DEBIT • PAID'}</span>
            </span>

            <button
              type="button"
              onClick={onClose}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.22)',
                background: 'rgba(255,255,255,0.14)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
              aria-label="Close drawer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="display-font tabular" style={{ fontSize: '2.15rem', fontWeight: 700, lineHeight: 1.1 }}>
            {isCredit ? '+' : '-'}
            {formatCurrency(tx.amount, currency)}
          </div>
          <div style={{ marginTop: 6, fontSize: '0.96rem', fontWeight: 700, opacity: 0.94 }}>
            {tx.counterparty || tx.bankName}
          </div>
          <div style={{ marginTop: 2, fontSize: '0.8rem', opacity: 0.8 }}>
            {formatDateTime(tx.transactionDate)}
          </div>
        </div>

        <div style={{ padding: '20px 24px', flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {tx.source === 'notification' ? (
              <span className="badge badge-cyan">
                <BellRing size={12} />
                <span>Auto-Captured Notification</span>
              </span>
            ) : (
              <span className="badge badge-neutral">Manual Ledger Entry</span>
            )}
            <span className="badge badge-neutral">{tx.paymentApp || 'Manual'}</span>
          </div>

          <div
            style={{
              background: 'var(--surface-alt)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              padding: 16,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 14,
            }}
          >
            <div>
              <div className="kpi-label" style={{ fontSize: '0.68rem' }}>Bank</div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: 2 }}>{tx.bankName || '-'}</div>
            </div>
            <div>
              <div className="kpi-label" style={{ fontSize: '0.68rem' }}>Account</div>
              <div className="mono" style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: 2 }}>
                {tx.accountNumberMasked || 'N/A'}
              </div>
            </div>
            <div>
              <div className="kpi-label" style={{ fontSize: '0.68rem' }}>Party</div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: 2 }}>
                {tx.counterparty || 'Not specified'}
              </div>
            </div>
            <div>
              <div className="kpi-label" style={{ fontSize: '0.68rem' }}>UPI Ref / UTR</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <span className="mono" style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                  {tx.upiReference || 'N/A'}
                </span>
                {tx.upiReference && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ padding: '3px 6px' }}
                    onClick={copyUtr}
                    title="Copy UTR"
                  >
                    <Copy size={12} />
                  </button>
                )}
              </div>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="kpi-label" style={{ fontSize: '0.68rem' }}>Description</div>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', marginTop: 2 }}>
                {tx.description || 'No description'}
              </div>
            </div>
          </div>

          {categories.length > 0 && (
            <div>
              <div className="kpi-label" style={{ fontSize: '0.7rem', marginBottom: 8 }}>
                Quick Recategorize
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {categories.map((cat) => {
                  const selected = Number(tx.categoryId) === Number(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryChange(cat.id)}
                      disabled={updatingCat}
                      style={{
                        border: selected
                          ? `1.5px solid ${cat.color}`
                          : '1px solid var(--border)',
                        background: selected ? `${cat.color}22` : 'var(--surface-alt)',
                        color: selected ? cat.color : 'var(--text-secondary)',
                        padding: '5px 11px',
                        borderRadius: 999,
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        transition: 'all 0.14s ease',
                      }}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tx.rawNotification && (
            <div>
              <div className="kpi-label" style={{ fontSize: '0.7rem', marginBottom: 8 }}>
                Raw Notification Payload
              </div>
              <div
                className="mono"
                style={{
                  background: '#090d14',
                  color: '#94a3b8',
                  padding: 13,
                  borderRadius: 12,
                  fontSize: '0.78rem',
                  border: '1px solid rgba(255,255,255,0.08)',
                  wordBreak: 'break-word',
                }}
              >
                {tx.rawNotification}
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              navigate(`/transactions/${tx.id}`);
            }}
          >
            <ExternalLink size={14} />
            <span>Full Receipt</span>
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            {onEdit && (
              <button type="button" className="btn btn-sm" onClick={() => onEdit(tx)}>
                <Edit2 size={14} />
                <span>Edit</span>
              </button>
            )}
            <button type="button" className="btn btn-sm btn-danger" onClick={handleDelete}>
              <Trash2 size={14} />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
