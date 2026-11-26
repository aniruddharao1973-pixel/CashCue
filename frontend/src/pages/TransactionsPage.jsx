import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { bankApi, categoryApi, transactionApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import TransactionModal from '../components/TransactionModal';

export default function TransactionsPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'INR';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [type, setType] = useState(searchParams.get('type') || 'all');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [bankAccountId, setBankAccountId] = useState(searchParams.get('bankAccountId') || '');
  const [categoryId, setCategoryId] = useState('');

  const [transactions, setTransactions] = useState([]);
  const [totals, setTotals] = useState({ credit: 0, debit: 0 });
  const [banks, setBanks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);

  const loadReferenceData = useCallback(async () => {
    try {
      const [bankRes, catRes] = await Promise.all([bankApi.list(), categoryApi.list()]);
      setBanks(bankRes.banks || []);
      setCategories(catRes.categories || []);
    } catch {
      // ignore
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 100 };
      if (type !== 'all') params.type = type;
      if (search.trim()) params.search = search.trim();
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (bankAccountId) params.bankAccountId = bankAccountId;
      if (categoryId) params.categoryId = categoryId;

      const data = await transactionApi.list(params);
      setTransactions(data.transactions || []);
      setTotals(data.totals || { credit: 0, debit: 0 });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [type, search, startDate, endDate, bankAccountId, categoryId]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Delete this transaction?')) return;
    try {
      await transactionApi.remove(id);
      loadTransactions();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete transaction');
    }
  };

  const clearFilters = () => {
    setType('all');
    setSearch('');
    setStartDate('');
    setEndDate('');
    setBankAccountId('');
    setCategoryId('');
    setSearchParams({});
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle">
            Credits: <strong className="text-credit">{formatCurrency(totals.credit, currency)}</strong> |
            Debits: <strong className="text-debit">{formatCurrency(totals.debit, currency)}</strong>
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
        >
          <Plus size={16} />
          <span>Add Transaction</span>
        </button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 12 }}>
          <div className="tabs">
            {['all', 'credit', 'debit'].map((t) => (
              <button
                key={t}
                className={`tab-btn ${type === t ? 'active' : ''}`}
                onClick={() => setType(t)}
              >
                {t === 'all' ? 'All' : t === 'credit' ? 'Credit' : 'Debit'}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 11, top: 12, color: 'var(--text-muted)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search merchant, bank, UPI ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end' }}>
          <div style={{ flex: '1 1 150px' }}>
            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>From Date</label>
            <input
              type="date"
              className="input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div style={{ flex: '1 1 150px' }}>
            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>To Date</label>
            <input
              type="date"
              className="input"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div style={{ flex: '1 1 170px' }}>
            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Bank Account</label>
            <select
              className="select"
              value={bankAccountId}
              onChange={(e) => setBankAccountId(e.target.value)}
            >
              <option value="">All Banks</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankName} ({b.accountNumberMasked})
                </option>
              ))}
            </select>
          </div>
          <div style={{ flex: '1 1 170px' }}>
            <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Category</label>
            <select
              className="select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button className="btn" onClick={clearFilters}>
            Reset
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p>Loading transactions...</p>
        ) : transactions.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No transactions found matching your filters.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date &amp; Time</th>
                  <th>Sender / Receiver</th>
                  <th>Bank &amp; Account</th>
                  <th>Category</th>
                  <th>UPI Ref</th>
                  <th>Source</th>
                  <th>Type</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="clickable"
                    onClick={() => navigate(`/transactions/${tx.id}`)}
                  >
                    <td style={{ fontSize: '0.84rem', whiteSpace: 'nowrap' }}>
                      {formatDateTime(tx.transactionDate)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{tx.counterparty || '-'}</div>
                      {tx.description && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {tx.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{tx.bankName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {tx.accountNumberMasked || '-'}
                      </div>
                    </td>
                    <td>
                      <span
                        className="badge"
                        style={{ background: `${tx.categoryColor}20`, color: tx.categoryColor }}
                      >
                        {tx.categoryName}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {tx.upiReference || '-'}
                    </td>
                    <td>
                      <span className="badge badge-neutral">
                        {tx.source === 'notification' ? 'Auto' : 'Manual'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${tx.type === 'credit' ? 'badge-credit' : 'badge-debit'}`}>
                        {tx.type.toUpperCase()}
                      </span>
                    </td>
                    <td
                      style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}
                      className={tx.type === 'credit' ? 'text-credit' : 'text-debit'}
                    >
                      {tx.type === 'credit' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        className="btn btn-sm"
                        style={{ marginRight: 6 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingTx(tx);
                          setModalOpen(true);
                        }}
                        title="Edit"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={(e) => handleDelete(e, tx.id)}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTransactions}
        initialData={editingTx}
        banks={banks}
        categories={categories}
      />
    </div>
  );
}
