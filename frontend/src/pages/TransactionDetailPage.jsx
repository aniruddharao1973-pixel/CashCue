import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit2, Trash2 } from 'lucide-react';
import { bankApi, categoryApi, transactionApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import TransactionModal from '../components/TransactionModal';

export default function TransactionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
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
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update category');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this transaction permanently?')) return;
    try {
      await transactionApi.remove(tx.id);
      navigate('/transactions', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Could not delete transaction');
    }
  };

  if (loading) return <div className="card">Loading transaction details...</div>;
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

  return (
    <div>
      <div className="page-header">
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

      <div className="card" style={{ maxWidth: 760 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div>
            <span className={`badge ${tx.type === 'credit' ? 'badge-credit' : 'badge-debit'}`}>
              {tx.type === 'credit' ? 'CREDIT (MONEY RECEIVED)' : 'DEBIT (MONEY SPENT)'}
            </span>
            <h1
              style={{ margin: '10px 0 4px', fontSize: '2.1rem' }}
              className={tx.type === 'credit' ? 'text-credit' : 'text-debit'}
            >
              {tx.type === 'credit' ? '+' : '-'}
              {formatCurrency(tx.amount, currency)}
            </h1>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {formatDateTime(tx.transactionDate)}
            </div>
          </div>

          <div style={{ minWidth: 200 }}>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              Category (Quick Update)
            </label>
            <select
              className="select"
              value={tx.categoryId || ''}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 18 }}>
          <div>
            <div className="kpi-label">Bank Name</div>
            <div style={{ fontWeight: 600, marginBottom: 14 }}>{tx.bankName}</div>

            <div className="kpi-label">Account Number (Masked)</div>
            <div style={{ fontWeight: 600, marginBottom: 14 }}>{tx.accountNumberMasked || 'Not specified'}</div>

            <div className="kpi-label">Sender / Receiver</div>
            <div style={{ fontWeight: 600, marginBottom: 14 }}>{tx.counterparty || 'Not specified'}</div>
          </div>

          <div>
            <div className="kpi-label">UPI Reference Number</div>
            <div style={{ fontWeight: 600, marginBottom: 14 }}>{tx.upiReference || 'N/A'}</div>

            <div className="kpi-label">Payment App &amp; Source</div>
            <div style={{ fontWeight: 600, marginBottom: 14 }}>
              {tx.paymentApp || 'Manual'} ({tx.source === 'notification' ? 'Auto-detected' : 'Manual entry'})
            </div>

            <div className="kpi-label">Description</div>
            <div style={{ fontWeight: 600, marginBottom: 14 }}>{tx.description || '-'}</div>
          </div>
        </div>

        {tx.rawNotification && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 6 }}>
            <div className="kpi-label" style={{ marginBottom: 6 }}>Original Bank Notification</div>
            <div
              style={{
                background: 'var(--surface-alt)',
                padding: 12,
                borderRadius: 10,
                fontSize: '0.88rem',
                border: '1px solid var(--border)',
              }}
            >
              {tx.rawNotification}
            </div>
          </div>
        )}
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
