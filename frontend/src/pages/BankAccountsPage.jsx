import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, CreditCard, Edit2, Landmark, Plus, Trash2, X } from 'lucide-react';
import { bankApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';
import { CardSkeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';

function getBankThemeClass(bankName) {
  const lower = String(bankName || '').toLowerCase();
  if (lower.includes('kotak')) return 'bank-kotak';
  if (lower.includes('hdfc')) return 'bank-hdfc';
  if (lower.includes('sbi') || lower.includes('state bank')) return 'bank-sbi';
  if (lower.includes('icici')) return 'bank-icici';
  if (lower.includes('axis')) return 'bank-axis';
  return 'bank-default';
}

export default function BankAccountsPage() {
  const { user } = useAuth();
  const toast = useToast();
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
        toast.success('Bank account updated');
      } else {
        await bankApi.create(form);
        toast.success('Bank account added');
      }
      setModalOpen(false);
      loadBanks();
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not save bank account';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleToggleTracking = async (bank) => {
    try {
      await bankApi.toggleTracking(bank.id, !bank.trackingEnabled);
      toast.info(
        `Notification tracking ${!bank.trackingEnabled ? 'enabled' : 'disabled'} for ${bank.bankName}`
      );
      loadBanks();
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not update tracking setting';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (bank) => {
    if (!window.confirm(`Remove ${bank.bankName} (${bank.accountNumberMasked})?`)) return;
    try {
      await bankApi.remove(bank.id);
      toast.success('Bank account removed');
      loadBanks();
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not delete bank account';
      setError(msg);
      toast.error(msg);
    }
  };

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">Bank Accounts</h1>
          <p className="page-subtitle">Manage linked accounts and control notification tracking</p>
        </div>
        <button className="btn btn-primary" onClick={() => openModal(null)}>
          <Plus size={16} />
          <span>Add Bank Account</span>
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <CardSkeleton count={3} />
      ) : banks.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Landmark}
            title="No bank accounts yet"
            subtitle="Add a bank account manually or receive a bank notification to register one automatically."
            action={
              <button className="btn btn-primary" onClick={() => openModal(null)}>
                <Plus size={16} />
                <span>Add Bank Account</span>
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid-3">
          {banks.map((bank, idx) => (
            <div
              className={`card card-interactive animate-in stagger-${(idx % 6) + 1}`}
              key={bank.id}
            >
              <div className={`bank-card-visual ${getBankThemeClass(bank.bankName)}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.74rem', opacity: 0.8, fontWeight: 700, textTransform: 'uppercase' }}>
                    {bank.accountType}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      className="btn btn-sm"
                      style={{
                        background: 'rgba(255,255,255,0.16)',
                        borderColor: 'rgba(255,255,255,0.2)',
                        color: '#fff',
                      }}
                      onClick={() => openModal(bank)}
                      title="Edit"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      className="btn btn-sm"
                      style={{
                        background: 'rgba(225,29,72,0.75)',
                        borderColor: 'transparent',
                        color: '#fff',
                      }}
                      onClick={() => handleDelete(bank)}
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div style={{ fontWeight: 800, fontSize: '1.12rem', marginTop: 14 }}>{bank.bankName}</div>
                <div
                  className="mono"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 6,
                    fontSize: '0.96rem',
                    opacity: 0.92,
                  }}
                >
                  <CreditCard size={16} />
                  <span>{bank.accountNumberMasked}</span>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px 4px',
                  borderBottom: '1px solid var(--border)',
                  marginBottom: 12,
                  fontSize: '0.84rem',
                }}
              >
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Credits</div>
                  <strong className="text-credit tabular">{formatCurrency(bank.totalCredit, currency)}</strong>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Debits</div>
                  <strong className="text-debit tabular">{formatCurrency(bank.totalDebit, currency)}</strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Txns</div>
                  <strong className="tabular">{bank.transactionCount}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <span
                  className={`badge ${bank.trackingEnabled ? 'badge-credit' : 'badge-neutral'}`}
                >
                  Tracking: {bank.trackingEnabled ? 'Active' : 'Paused'}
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
                <span>View Bank Transactions</span>
                <ChevronRight size={15} />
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
                  placeholder="e.g. Kotak Mahindra Bank, HDFC Bank"
                  required
                />
              </div>
              <div className="field">
                <label>Account Number (Last 4 digits or masked)</label>
                <input
                  className="input mono"
                  value={form.accountNumberMasked}
                  onChange={(e) => setForm({ ...form, accountNumberMasked: e.target.value })}
                  placeholder="e.g. XXXX6272"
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
