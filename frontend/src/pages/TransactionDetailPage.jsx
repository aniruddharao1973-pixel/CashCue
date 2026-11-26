import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BellRing,
  Copy,
  Edit2,
  FileText,
  Trash2,
} from 'lucide-react';
import { bankApi, categoryApi, reportApi, transactionApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { downloadBlob, formatCurrency, formatDateTime } from '../utils/format';
import { TableSkeleton } from '../components/Skeleton';
import TransactionModal from '../components/TransactionModal';

export default function TransactionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const currency = user?.currency || 'INR';

  const [tx, setTx] = useState(null);
  const [banks, setBanks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [txRes, bankRes, catRes] = await Promise.all([
        transactionApi.get(id),
        bankApi.list(),
        categoryApi.list(),
      ]);
      setTx(txRes.transaction);
      setBanks(bankRes.banks || []);
      setCategories(catRes.categories || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Transaction not found');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleCategoryChange = async (newCategoryId) => {
    try {
      const res = await transactionApi.update(tx.id, { categoryId: newCategoryId });
      setTx(res.transaction);
      toast.success(`Category updated to ${res.transaction.categoryName}`);
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not update category';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this transaction permanently?')) return;
    try {
      await transactionApi.remove(tx.id);
      toast.success('Transaction deleted');
      navigate('/transactions', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not delete transaction';
      setError(msg);
      toast.error(msg);
    }
  };

  const copyUpiRef = () => {
    if (!tx?.upiReference) return;
    navigator.clipboard?.writeText(tx.upiReference);
    toast.success('UPI Reference copied');
  };

  const handleExportPdf = async () => {
    if (!tx) return;
    try {
      const day = tx.transactionDate ? new Date(tx.transactionDate).toISOString().slice(0, 10) : undefined;
      const blob = await reportApi.exportPdf({ startDate: day, endDate: day });
      downloadBlob(blob, `cashcue-receipt-${tx.id}.pdf`);
      toast.success('Exported PDF receipt statement');
    } catch {
      toast.error('Failed to export PDF');
    }
  };

  if (loading) {
    return (
      <div className="card">
        <TableSkeleton rows={4} />
      </div>
    );
  }
  if (error || !tx) {
    return (
      <div className="card">
        <div className="alert alert-error">{error || 'Transaction not found'}</div>
        <button type="button" className="btn" onClick={() => navigate('/transactions')}>
          <ArrowLeft size={16} />
          <span>Back to Ledger</span>
        </button>
      </div>
    );
  }

  const isCredit = tx.type === 'credit';

  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="page-header animate-in">
        <button type="button" className="btn" onClick={() => navigate('/transactions')}>
          <ArrowLeft size={16} />
          <span>Back to Ledger</span>
        </button>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn" onClick={handleExportPdf}>
            <FileText size={16} />
            <span>Export PDF</span>
          </button>
          <button type="button" className="btn" onClick={() => setEditOpen(true)}>
            <Edit2 size={16} />
            <span>Edit Receipt</span>
          </button>
          <button type="button" className="btn btn-danger" onClick={handleDelete}>
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      <div className="card animate-in" style={{ overflow: 'hidden', padding: 0 }}>
        <div
          style={{
            padding: '28px 28px',
            background: isCredit
              ? 'linear-gradient(135deg, #064e3b, #059669)'
              : 'linear-gradient(135deg, #881337, #e11d48)',
            color: '#fff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <span
                className="badge"
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  color: '#fff',
                  border: '1px solid rgba(255,255,255,0.22)',
                }}
              >
                {isCredit ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                <span>{isCredit ? 'CREDIT • RECEIVED' : 'DEBIT • PAID'}</span>
              </span>
              {tx.source === 'notification' && (
                <span
                  className="badge"
                  style={{ background: 'rgba(6, 182, 212, 0.25)', color: '#cffafe' }}
                >
                  <BellRing size={12} />
                  <span>Auto-Captured</span>
                </span>
              )}
            </div>

            <h1 className="display-font tabular" style={{ margin: '4px 0', fontSize: '2.55rem', fontWeight: 700 }}>
              {isCredit ? '+' : '-'}
              {formatCurrency(tx.amount, currency)}
            </h1>
            <div style={{ fontSize: '1rem', fontWeight: 700, opacity: 0.95 }}>
              {tx.counterparty || tx.bankName}
            </div>
            <div style={{ opacity: 0.82, fontSize: '0.86rem', marginTop: 2 }}>
              {formatDateTime(tx.transactionDate)}
            </div>
          </div>

          <div
            style={{
              padding: '12px 16px',
              borderRadius: 16,
              background: 'rgba(0,0,0,0.18)',
              border: '1px solid rgba(255,255,255,0.16)',
            }}
          >
            <div style={{ fontSize: '0.7rem', opacity: 0.78, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Receipt ID
            </div>
            <div className="mono" style={{ fontWeight: 700, fontSize: '1rem', marginTop: 2 }}>
              #CC-{String(tx.id).padStart(5, '0')}
            </div>
          </div>
        </div>

        <div style={{ padding: 28 }}>
          <div className="grid-2" style={{ gap: 20 }}>
            <div>
              <div className="kpi-label">Bank Name</div>
              <div style={{ fontWeight: 700, marginTop: 3, marginBottom: 16 }}>{tx.bankName}</div>

              <div className="kpi-label">Account Number</div>
              <div className="mono" style={{ fontWeight: 700, marginTop: 3, marginBottom: 16 }}>
                {tx.accountNumberMasked || 'Not specified'}
              </div>

              <div className="kpi-label">Sender / Receiver</div>
              <div style={{ fontWeight: 700, marginTop: 3 }}>{tx.counterparty || 'Not specified'}</div>
            </div>

            <div>
              <div className="kpi-label">UPI Reference / UTR</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 3, marginBottom: 16 }}>
                <span className="mono" style={{ fontWeight: 700 }}>{tx.upiReference || 'N/A'}</span>
                {tx.upiReference && (
                  <button type="button" className="btn btn-sm" onClick={copyUpiRef} title="Copy UPI Reference">
                    <Copy size={13} />
                  </button>
                )}
              </div>

              <div className="kpi-label">Payment App &amp; Source</div>
              <div style={{ fontWeight: 700, marginTop: 3, marginBottom: 16 }}>
                {tx.paymentApp || 'Manual'} ({tx.source === 'notification' ? 'Auto Notification' : 'Manual Entry'})
              </div>

              <div className="kpi-label">Description</div>
              <div style={{ fontWeight: 700, marginTop: 3 }}>{tx.description || '-'}</div>
            </div>
          </div>

          <div className="receipt-divider" />

          {categories.length > 0 && (
            <div style={{ marginBottom: tx.rawNotification ? 20 : 0 }}>
              <div className="kpi-label" style={{ marginBottom: 10 }}>
                Category Classification (Click to update)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {categories.map((c) => {
                  const active = Number(tx.categoryId) === Number(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleCategoryChange(c.id)}
                      style={{
                        border: active ? `1.5px solid ${c.color}` : '1px solid var(--border)',
                        background: active ? `${c.color}22` : 'var(--surface-alt)',
                        color: active ? c.color : 'var(--text-secondary)',
                        padding: '6px 13px',
                        borderRadius: 999,
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tx.rawNotification && (
            <div>
              <div className="kpi-label" style={{ marginBottom: 8 }}>Original Bank Notification</div>
              <div
                className="mono"
                style={{
                  background: '#090d14',
                  color: '#94a3b8',
                  padding: 16,
                  borderRadius: 14,
                  fontSize: '0.84rem',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                {tx.rawNotification}
              </div>
            </div>
          )}
        </div>
      </div>

      <TransactionModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={loadDetail}
        initialData={tx}
        banks={banks}
        categories={categories}
      />
    </div>
  );
}
