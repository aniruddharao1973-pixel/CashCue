import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Edit2, Trash2 } from 'lucide-react';
import { bankApi, categoryApi, transactionApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import TransactionModal from '../components/TransactionModal';
import { TableSkeleton } from '../components/Skeleton';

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
      const res = await transactionApi.update(tx.id, {
        categoryId: newCategoryId ? parseInt(newCategoryId, 10) : null,
      });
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
        <button className="btn" onClick={() => navigate('/transactions')}>
          <ArrowLeft size={16} />
          <span>Back to Transactions</span>
        </button>
      </div>
    );
  }

  const isCredit = tx.type === 'credit';

  return (
    <div>
      <div className="page-header animate-in">
        <button className="btn" onClick={() => navigate('/transactions')}>
          <ArrowLeft size={16} />
          <span>Back to Transactions</span>
        </button>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn" onClick={() => setEditOpen(true)}>
            <Edit2 size={16} />
            <span>Edit</span>
          </button>
          <button className="btn btn-danger" onClick={handleDelete}>
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      <div className="card animate-in" style={{ maxWidth: 800, overflow: 'hidden', padding: 0 }}>
        <div
          style={{
            padding: '24px 26px',
            background: isCredit
              ? 'linear-gradient(135deg, #065f46, #059669)'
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
            <span
              className="badge"
              style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', marginBottom: 10 }}
            >
              {isCredit ? 'CREDIT • MONEY RECEIVED' : 'DEBIT • MONEY SPENT'}
            </span>
            <h1 className="tabular" style={{ margin: '4px 0', fontSize: '2.35rem', fontWeight: 800 }}>
              {isCredit ? '+' : '-'}
              {formatCurrency(tx.amount, currency)}
            </h1>
            <div style={{ opacity: 0.85, fontSize: '0.9rem' }}>
              {formatDateTime(tx.transactionDate)}
            </div>
          </div>

          <div style={{ minWidth: 210 }}>
            <label style={{ display: 'block', fontSize: '0.76rem', opacity: 0.82, marginBottom: 6 }}>
              Category (Quick Update)
            </label>
            <select
              className="select"
              value={tx.categoryId || ''}
              onChange={(e) => handleCategoryChange(e.target.value)}
              style={{
                background: 'rgba(255,255,255,0.16)',
                color: '#fff',
                borderColor: 'rgba(255,255,255,0.3)',
              }}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id} style={{ color: '#0f172a' }}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ padding: 26 }}>
          <div className="grid-2" style={{ gap: 20 }}>
            <div>
              <div className="kpi-label">Bank Name</div>
              <div style={{ fontWeight: 700, marginBottom: 16 }}>{tx.bankName}</div>

              <div className="kpi-label">Account Number (Masked)</div>
              <div className="mono" style={{ fontWeight: 700, marginBottom: 16 }}>
                {tx.accountNumberMasked || 'Not specified'}
              </div>

              <div className="kpi-label">Sender / Receiver</div>
              <div style={{ fontWeight: 700, marginBottom: 16 }}>{tx.counterparty || 'Not specified'}</div>
            </div>

            <div>
              <div className="kpi-label">UPI Reference Number</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <span className="mono" style={{ fontWeight: 700 }}>{tx.upiReference || 'N/A'}</span>
                {tx.upiReference && (
                  <button className="btn btn-sm" onClick={copyUpiRef} title="Copy UPI Reference">
                    <Copy size={13} />
                  </button>
                )}
              </div>

              <div className="kpi-label">Payment App &amp; Source</div>
              <div style={{ fontWeight: 700, marginBottom: 16 }}>
                {tx.paymentApp || 'Manual'} ({tx.source === 'notification' ? 'Auto-detected' : 'Manual entry'})
              </div>

              <div className="kpi-label">Description</div>
              <div style={{ fontWeight: 700, marginBottom: 16 }}>{tx.description || '-'}</div>
            </div>
          </div>

          {tx.rawNotification && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, marginTop: 8 }}>
              <div className="kpi-label" style={{ marginBottom: 8 }}>Original Bank Notification</div>
              <div
                className="mono"
                style={{
                  background: 'var(--surface-alt)',
                  padding: 14,
                  borderRadius: 12,
                  fontSize: '0.84rem',
                  border: '1px solid var(--border)',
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
