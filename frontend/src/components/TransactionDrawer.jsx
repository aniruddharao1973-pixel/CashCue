import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  Building2,
  Check,
  Clock,
  Copy,
  CreditCard,
  Edit2,
  ExternalLink,
  FileText,
  Hash,
  Smartphone,
  Terminal,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { transactionApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import AvatarBadge from './AvatarBadge';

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

  useEffect(() => {
    if (!tx) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tx, onClose]);

  if (!tx) return null;

  const isCredit = tx.type === 'credit';

  const handleCategoryChange = async (catId) => {
    if (updatingCat || Number(tx.categoryId) === Number(catId)) return;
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

  const copyText = (value, label) => {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    toast.success(`${label} copied`);
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Obsidian Hero Header with Subtle Semantic Glow */}
        <div className={`drawer-hero ${isCredit ? 'credit' : 'debit'}`}>
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 18,
            }}
          >
            <span
              className="badge"
              style={{
                background: isCredit ? 'rgba(16, 185, 129, 0.18)' : 'rgba(244, 63, 94, 0.18)',
                color: isCredit ? '#6ee7b7' : '#fda4af',
                border: `1px solid ${isCredit ? 'rgba(16, 185, 129, 0.34)' : 'rgba(244, 63, 94, 0.34)'}`,
                fontWeight: 800,
                letterSpacing: '0.05em',
              }}
            >
              {isCredit ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
              <span>{isCredit ? 'CREDIT • RECEIVED' : 'DEBIT • PAID'}</span>
            </span>

            <button
              type="button"
              onClick={onClose}
              className="drawer-close-btn"
              aria-label="Close drawer"
              title="Close (Esc)"
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ position: 'relative', zIndex: 1 }}>
            <div
              className="display-font tabular"
              style={{
                fontSize: '2.25rem',
                fontWeight: 800,
                lineHeight: 1.08,
                color: '#ffffff',
                letterSpacing: '-0.02em',
              }}
            >
              <span style={{ color: isCredit ? '#34d399' : '#fb7185', marginRight: 2 }}>
                {isCredit ? '+' : '-'}
              </span>
              {formatCurrency(tx.amount, currency)}
            </div>

            <div
              style={{
                marginTop: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 11,
                padding: '10px 12px',
                borderRadius: 14,
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
              }}
            >
              <AvatarBadge
                name={tx.counterparty || tx.bankName || 'TX'}
                color={tx.categoryColor || (isCredit ? '#10b981' : '#f43f5e')}
                size={36}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    color: '#ffffff',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {tx.counterparty || tx.bankName || 'Transaction'}
                </div>
                <div
                  style={{
                    marginTop: 2,
                    fontSize: '0.76rem',
                    color: 'rgba(226, 232, 240, 0.72)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Clock size={11} />
                  <span>{formatDateTime(tx.transactionDate)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="drawer-body">
          {/* Source & Channel Pills */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {tx.source === 'notification' ? (
              <span className="badge badge-cyan">
                <BellRing size={12} />
                <span>Auto-Captured</span>
              </span>
            ) : (
              <span className="badge badge-neutral">Manual Entry</span>
            )}
            <span className="badge badge-neutral">
              <Smartphone size={12} />
              <span>{tx.paymentApp || 'Manual'}</span>
            </span>
            {tx.categoryName && (
              <span
                className="badge"
                style={{
                  background: `${tx.categoryColor || '#64748b'}1c`,
                  color: tx.categoryColor || '#64748b',
                  border: `1px solid ${tx.categoryColor || '#64748b'}38`,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: tx.categoryColor || '#64748b',
                  }}
                />
                <span>{tx.categoryName}</span>
              </span>
            )}
          </div>

          {/* Structured Receipt Metadata Card */}
          <div className="drawer-details-card">
            <div className="drawer-detail-item">
              <div className="drawer-detail-label">
                <Building2 size={11} />
                <span>Bank</span>
              </div>
              <div className="drawer-detail-value">{tx.bankName || '—'}</div>
            </div>

            <div className="drawer-detail-item">
              <div className="drawer-detail-label">
                <CreditCard size={11} />
                <span>Account</span>
              </div>
              <div className="drawer-detail-value mono">{tx.accountNumberMasked || 'N/A'}</div>
            </div>

            <div className="drawer-detail-item">
              <div className="drawer-detail-label">
                <User size={11} />
                <span>Party</span>
              </div>
              <div className="drawer-detail-value">{tx.counterparty || 'Not specified'}</div>
            </div>

            <div className="drawer-detail-item">
              <div className="drawer-detail-label">
                <Hash size={11} />
                <span>UPI Ref / UTR</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="drawer-detail-value mono" style={{ fontSize: '0.84rem' }}>
                  {tx.upiReference || 'N/A'}
                </span>
                {tx.upiReference && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ padding: '3px 6px', height: 24, borderRadius: 7 }}
                    onClick={() => copyText(tx.upiReference, 'UPI Reference')}
                    title="Copy UTR"
                  >
                    <Copy size={11} />
                  </button>
                )}
              </div>
            </div>

            <div
              className="drawer-detail-item"
              style={{
                gridColumn: '1 / -1',
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
              }}
            >
              <div className="drawer-detail-label">
                <FileText size={11} />
                <span>Description</span>
              </div>
              <div className="drawer-detail-value" style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                {tx.description || 'No description'}
              </div>
            </div>
          </div>

          {/* Quick Recategorize */}
          {categories.length > 0 && (
            <div>
              <div
                className="kpi-label"
                style={{
                  fontSize: '0.7rem',
                  marginBottom: 10,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>Quick Recategorize</span>
                {updatingCat && (
                  <span style={{ fontSize: '0.68rem', color: 'var(--primary)', fontWeight: 700 }}>
                    Saving...
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {categories.map((cat) => {
                  const selected = Number(tx.categoryId) === Number(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className="drawer-cat-chip"
                      onClick={() => handleCategoryChange(cat.id)}
                      disabled={updatingCat}
                      style={
                        selected
                          ? {
                              borderColor: cat.color,
                              background: `${cat.color}20`,
                              color: cat.color,
                              boxShadow: `0 0 0 1px ${cat.color}30`,
                            }
                          : undefined
                      }
                    >
                      {selected ? (
                        <Check size={12} strokeWidth={2.8} />
                      ) : (
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: cat.color,
                            opacity: 0.85,
                          }}
                        />
                      )}
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Raw Notification Payload */}
          {tx.rawNotification && (
            <div className="drawer-payload-box">
              <div className="drawer-payload-header">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Terminal size={12} />
                  <span>Raw Notification Payload</span>
                </span>
                <button
                  type="button"
                  onClick={() => copyText(tx.rawNotification, 'Notification text')}
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: '#cbd5e1',
                    borderRadius: 7,
                    padding: '3px 8px',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
                  }}
                >
                  <Copy size={11} />
                  <span>Copy</span>
                </button>
              </div>
              <div className="drawer-payload-content mono">{tx.rawNotification}</div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="drawer-footer">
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
