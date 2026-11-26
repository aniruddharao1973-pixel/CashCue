import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit2, Landmark, Plus, Trash2, X } from 'lucide-react';
import { bankApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/format';

export default function BankAccountsPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'INR';
  const navigate = useNavigate();

  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    bankName: '',
    accountNumberMasked: '',
    accountType: 'Savings',
    trackingEnabled: true,
  });

  const loadBanks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bankApi.list();
      setBanks(res.banks || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load bank accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBanks();
  }, [loadBanks]);

  const openModal = (bank = null) => {
    setEditing(bank);
    setForm(
      bank
        ? {
            bankName: bank.bankName,
            accountNumberMasked: bank.accountNumberMasked,
            accountType: bank.accountType,
            trackingEnabled: bank.trackingEnabled,
          }
        : {
            bankName: '',
            accountNumberMasked: '',
            accountType: 'Savings',
            trackingEnabled: true,
          }
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await bankApi.update(editing.id, form);
      } else {
        await bankApi.create(form);
      }
      setModalOpen(false);
      loadBanks();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save bank account');
    }
  };

  const handleToggleTracking = async (bank) => {
    try {
      await bankApi.toggleTracking(bank.id, !bank.trackingEnabled);
      loadBanks();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update tracking setting');
    }
  };

  const handleDelete = async (bank) => {
    if (!window.confirm(`Remove ${bank.bankName} (${bank.accountNumberMasked})?`)) return;
    try {
      await bankApi.remove(bank.id);
      loadBanks();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not delete bank account');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Bank Accounts</h1>
          <p className="page-subtitle">Manage bank accounts and control automatic notification tracking</p>
        </div>
        <button className="btn btn-primary" onClick={() => openModal(null)}>
          <Plus size={16} />
          <span>Add Bank Account</span>
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card">Loading bank accounts...</div>
      ) : banks.length === 0 ? (
        <div className="card">
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            No bank accounts added yet. Add a bank account or receive a bank notification to register one automatically.
          </p>
        </div>
      ) : (
        <div className="grid-3">
          {banks.map((bank) => (
            <div className="card" key={bank.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: 'var(--primary-soft)',
                      color: 'var(--primary)',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <Landmark size={20} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700 }}>{bank.bankName}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      {bank.accountNumberMasked} • {bank.accountType}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button className="btn btn-sm" onClick={() => openModal(bank)} title="Edit">
                    <Edit2 size={14} />
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(bank)} title="Delete">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderTop: '1px solid var(--border)',
                  borderBottom: '1px solid var(--border)',
                  marginBottom: 12,
                  fontSize: '0.86rem',
                }}
              >
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Credits</div>
                  <strong className="text-credit">{formatCurrency(bank.totalCredit, currency)}</strong>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Debits</div>
                  <strong className="text-debit">{formatCurrency(bank.totalDebit, currency)}</strong>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Txns</div>
                  <strong>{bank.transactionCount}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                  Notification Tracking: {bank.trackingEnabled ? 'Enabled' : 'Disabled'}
                </span>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={bank.trackingEnabled}
                    onChange={() => handleToggleTracking(bank)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <button
                className="btn"
                style={{ width: '100%' }}
                onClick={() => navigate(`/transactions?bankAccountId=${bank.id}`)}
              >
                View Bank Transactions
              </button>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editing ? 'Edit Bank Account' : 'Add Bank Account'}</h3>
              <button className="btn btn-sm" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="field">
                <label>Bank Name</label>
                <input
                  className="input"
                  value={form.bankName}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  placeholder="e.g. HDFC Bank, State Bank of India"
                  required
                />
              </div>
              <div className="field">
                <label>Account Number (Last 4 digits or masked)</label>
                <input
                  className="input"
                  value={form.accountNumberMasked}
                  onChange={(e) => setForm({ ...form, accountNumberMasked: e.target.value })}
                  placeholder="e.g. XXXX1234"
                  required
                />
              </div>
              <div className="field">
                <label>Account Type</label>
                <select
                  className="select"
                  value={form.accountType}
                  onChange={(e) => setForm({ ...form, accountType: e.target.value })}
                >
                  <option value="Savings">Savings</option>
                  <option value="Current">Current</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="Wallet">Wallet</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Enable Notification Tracking</span>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={form.trackingEnabled}
                    onChange={(e) => setForm({ ...form, trackingEnabled: e.target.checked })}
                  />
                  <span className="slider" />
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Bank
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
