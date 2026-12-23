import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Edit2, Landmark, Plus, Trash2, X } from 'lucide-react';
import { bankApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveSync } from '../context/LiveSyncContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';
import BankCardVisual from '../components/BankCardVisual';
import EmptyState from '../components/EmptyState';
import { CardSkeleton } from '../components/Skeleton';

export default function BankAccountsPage() {
  const { user } = useAuth();
  const { syncTick } = useLiveSync();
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

  const loadBanks = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await bankApi.list();
      setBanks(res.banks || []);
    } catch (err) {
      if (!silent) setError(err.response?.data?.error || 'Failed to load bank accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBanks(false);
  }, [loadBanks]);

  useEffect(() => {
    if (syncTick > 0) loadBanks(true);
  }, [syncTick, loadBanks]);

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
        `Notification tracking ${!bank.trackingEnabled ? 'enabled' : 'paused'} for ${bank.bankName}`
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

  const activeTrackingCount = banks.filter((b) => b.trackingEnabled).length;
  const totalVolume = banks.reduce(
    (sum, b) => sum + Number(b.totalCredit || 0) + Number(b.totalDebit || 0),
    0
  );

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">Bank Accounts &amp; Sync</h1>
          <p className="page-subtitle">
            Physical bank wallet view with real-time notification capture controls
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openModal(null)}>
          <Plus size={16} />
          <span>Add Bank Account</span>
        </button>
      </div>

      <div className="kpi-grid animate-in">
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Linked Accounts</div>
          <div className="kpi-value">{banks.length}</div>
        </div>
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Active Auto-Tracking</div>
          <div className="kpi-value text-credit">{activeTrackingCount}</div>
        </div>
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Combined Tracked Volume</div>
          <div className="kpi-value">{formatCurrency(totalVolume, currency)}</div>
        </div>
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
              <button type="button" className="btn btn-primary" onClick={() => openModal(null)}>
                <Plus size={16} />
                <span>Add Bank Account</span>
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid-3">
          {banks.map((bank, idx) => {
            const cr = Number(bank.totalCredit || 0);
            const db = Number(bank.totalDebit || 0);
            const total = Math.max(1, cr + db);
            const inPct = cr + db > 0 ? Math.round((cr / total) * 100) : 50;

            return (
              <div
                className={`card card-interactive animate-in stagger-${(idx % 6) + 1}`}
                key={bank.id}
                style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
              >
                <BankCardVisual
                  bank={bank}
                  actions={
                    <>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          background: 'rgba(255,255,255,0.16)',
                          borderColor: 'rgba(255,255,255,0.2)',
                          color: '#fff',
                          padding: '5px 8px',
                        }}
                        onClick={() => openModal(bank)}
                        title="Edit"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          background: 'rgba(225,29,72,0.8)',
                          borderColor: 'transparent',
                          color: '#fff',
                          padding: '5px 8px',
                        }}
                        onClick={() => handleDelete(bank)}
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  }
                />

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 8,
                      fontSize: '0.84rem',
                    }}
                  >
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Inflow</div>
                      <strong className="text-credit tabular">
                        {formatCurrency(bank.totalCredit, currency)}
                      </strong>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Txns</div>
                      <strong className="tabular">{bank.transactionCount}</strong>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Outflow</div>
                      <strong className="text-debit tabular">
                        {formatCurrency(bank.totalDebit, currency)}
                      </strong>
                    </div>
                  </div>

                  <div className="split-ratio-track" style={{ background: 'var(--surface-alt)' }}>
                    <div className="split-ratio-in" style={{ width: `${inPct}%` }} />
                    <div className="split-ratio-out" style={{ width: `${100 - inPct}%` }} />
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Auto Notification Sync</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {bank.trackingEnabled ? 'Capturing payments automatically' : 'Capture paused'}
                    </div>
                  </div>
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
                  type="button"
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() => navigate(`/transactions?bankAccountId=${bank.id}`)}
                >
                  <span>View Bank Ledger</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editing ? 'Edit Bank Account' : 'Link Bank Account'}</h3>
              <button type="button" className="btn btn-sm" onClick={() => setModalOpen(false)}>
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
                <label>Account Number (Masked)</label>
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
