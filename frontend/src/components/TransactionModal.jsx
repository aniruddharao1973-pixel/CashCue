import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, X } from 'lucide-react';
import { transactionApi } from '../api/client';
import { useToast } from '../context/ToastContext';

function toLocalDateTimeInput(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function TransactionModal({
  open,
  onClose,
  onSaved,
  initialData = null,
  banks = [],
  categories = [],
}) {
  const toast = useToast();
  const [form, setForm] = useState({
    type: 'debit',
    amount: '',
    bankAccountId: '',
    bankName: '',
    accountNumberMasked: '',
    categoryId: '',
    transactionDate: toLocalDateTimeInput(),
    upiReference: '',
    counterparty: '',
    paymentApp: 'Manual',
    description: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialData) {
      setForm({
        type: initialData.type || 'debit',
        amount: initialData.amount ?? '',
        bankAccountId: initialData.bankAccountId ? String(initialData.bankAccountId) : '',
        bankName: initialData.bankName || '',
        accountNumberMasked: initialData.accountNumberMasked || '',
        categoryId: initialData.categoryId ? String(initialData.categoryId) : '',
        transactionDate: toLocalDateTimeInput(initialData.transactionDate),
        upiReference: initialData.upiReference || '',
        counterparty: initialData.counterparty || '',
        paymentApp: initialData.paymentApp || 'Manual',
        description: initialData.description || '',
      });
    } else {
      setForm({
        type: 'debit',
        amount: '',
        bankAccountId: banks[0]?.id ? String(banks[0].id) : '',
        bankName: banks[0]?.bankName || '',
        accountNumberMasked: banks[0]?.accountNumberMasked || '',
        categoryId: '',
        transactionDate: toLocalDateTimeInput(),
        upiReference: '',
        counterparty: '',
        paymentApp: 'Manual',
        description: '',
      });
    }
  }, [open, initialData, banks]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        type: form.type,
        amount: parseFloat(form.amount),
        bankAccountId: form.bankAccountId ? parseInt(form.bankAccountId, 10) : null,
        bankName: form.bankName,
        accountNumberMasked: form.accountNumberMasked,
        categoryId: form.categoryId ? parseInt(form.categoryId, 10) : null,
        transactionDate: form.transactionDate
          ? new Date(form.transactionDate).toISOString()
          : new Date().toISOString(),
        upiReference: form.upiReference,
        counterparty: form.counterparty,
        paymentApp: form.paymentApp,
        description: form.description,
      };
      if (initialData?.id) {
        await transactionApi.update(initialData.id, payload);
        toast.success('Transaction updated');
      } else {
        await transactionApi.create(payload);
        toast.success('Transaction recorded');
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to save transaction';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ margin: 0 }}>{initialData?.id ? 'Edit Transaction' : 'Record Transaction'}</h3>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Log a debit or credit entry into your CashCue ledger
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="tabs" style={{ width: '100%', marginBottom: 14 }}>
            <button
              type="button"
              className={`tab-btn ${form.type === 'debit' ? 'active' : ''}`}
              style={{
                flex: 1,
                color: form.type === 'debit' ? 'var(--debit)' : undefined,
              }}
              onClick={() => setForm({ ...form, type: 'debit' })}
            >
              <ArrowUpRight size={15} />
              <span>Debit (Paid)</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${form.type === 'credit' ? 'active' : ''}`}
              style={{
                flex: 1,
                color: form.type === 'credit' ? 'var(--credit)' : undefined,
              }}
              onClick={() => setForm({ ...form, type: 'credit' })}
            >
              <ArrowDownLeft size={15} />
              <span>Credit (Received)</span>
            </button>
          </div>

          <div
            style={{
              background: 'var(--surface-alt)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              padding: '12px 16px',
              marginBottom: 14,
            }}
          >
            <div className="kpi-label" style={{ fontSize: '0.68rem', marginBottom: 4 }}>
              Amount (INR)
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                className="display-font"
                style={{
                  fontSize: '1.6rem',
                  fontWeight: 700,
                  color: form.type === 'credit' ? 'var(--credit)' : 'var(--debit)',
                }}
              >
                ₹
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="display-font tabular"
                style={{
                  width: '100%',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text)',
                  fontSize: '1.85rem',
                  fontWeight: 700,
                  outline: 'none',
                }}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="0.00"
                required
              />
            </div>
          </div>

          <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Bank Account</label>
              <select
                className="select"
                value={form.bankAccountId}
                onChange={(e) => {
                  const selected = banks.find((b) => String(b.id) === e.target.value);
                  setForm({
                    ...form,
                    bankAccountId: e.target.value,
                    bankName: selected ? selected.bankName : form.bankName,
                    accountNumberMasked: selected ? selected.accountNumberMasked : form.accountNumberMasked,
                  });
                }}
              >
                <option value="">Other / Manual</option>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bankName} ({b.accountNumberMasked})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Category</label>
              <select
                className="select"
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                <option value="">Auto Detect</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!form.bankAccountId && (
            <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Bank Name</label>
                <input
                  className="input"
                  value={form.bankName}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  placeholder="e.g. Kotak Mahindra Bank"
                />
              </div>
              <div className="field">
                <label>Masked Account</label>
                <input
                  className="input mono"
                  value={form.accountNumberMasked}
                  onChange={(e) => setForm({ ...form, accountNumberMasked: e.target.value })}
                  placeholder="e.g. XXXX6272"
                />
              </div>
            </div>
          )}

          <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Counterparty / Merchant</label>
              <input
                className="input"
                value={form.counterparty}
                onChange={(e) => setForm({ ...form, counterparty: e.target.value })}
                placeholder="e.g. Swiggy, Venkat Rao"
              />
            </div>
            <div className="field">
              <label>Date &amp; Time</label>
              <input
                type="datetime-local"
                className="input"
                value={form.transactionDate}
                onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
              />
            </div>
          </div>

          <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>UPI Reference</label>
              <input
                className="input mono"
                value={form.upiReference}
                onChange={(e) => setForm({ ...form, upiReference: e.target.value })}
                placeholder="Optional UTR"
              />
            </div>
            <div className="field">
              <label>Payment App</label>
              <input
                className="input"
                value={form.paymentApp}
                onChange={(e) => setForm({ ...form, paymentApp: e.target.value })}
                placeholder="Google Pay / Manual"
              />
            </div>
          </div>

          <div className="field">
            <label>Notes</label>
            <input
              className="input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Transaction note or description"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : initialData?.id ? 'Save Changes' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
