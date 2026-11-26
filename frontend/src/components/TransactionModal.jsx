import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { transactionApi } from '../api/client';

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
        bankName: '',
        accountNumberMasked: '',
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
        transactionDate: form.transactionDate ? new Date(form.transactionDate).toISOString() : new Date().toISOString(),
        upiReference: form.upiReference,
        counterparty: form.counterparty,
        paymentApp: form.paymentApp,
        description: form.description,
      };
      if (initialData?.id) {
        await transactionApi.update(initialData.id, payload);
      } else {
        await transactionApi.create(payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save transaction');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>{initialData?.id ? 'Edit Transaction' : 'Add Manual Transaction'}</h3>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Type</label>
              <select
                className="select"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="debit">Debit (Expense)</option>
                <option value="credit">Credit (Income)</option>
              </select>
            </div>
            <div className="field">
              <label>Amount (INR)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="input"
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
              <label>Category (blank = auto-detect)</label>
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
                  placeholder="e.g. HDFC Bank"
                />
              </div>
              <div className="field">
                <label>Account Number (Masked)</label>
                <input
                  className="input"
                  value={form.accountNumberMasked}
                  onChange={(e) => setForm({ ...form, accountNumberMasked: e.target.value })}
                  placeholder="e.g. XXXX1234"
                />
              </div>
            </div>
          )}

          <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Sender / Receiver</label>
              <input
                className="input"
                value={form.counterparty}
                onChange={(e) => setForm({ ...form, counterparty: e.target.value })}
                placeholder="e.g. Swiggy, Amazon, Rahul"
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
              <label>UPI Reference Number</label>
              <input
                className="input"
                value={form.upiReference}
                onChange={(e) => setForm({ ...form, upiReference: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div className="field">
              <label>Payment App</label>
              <input
                className="input"
                value={form.paymentApp}
                onChange={(e) => setForm({ ...form, paymentApp: e.target.value })}
                placeholder="Google Pay / PhonePe / Manual"
              />
            </div>
          </div>

          <div className="field">
            <label>Description / Notes</label>
            <textarea
              className="textarea"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Transaction notes"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : initialData?.id ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
