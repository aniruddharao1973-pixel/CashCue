import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  LayoutList,
  Plus,
  RotateCcw,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import { bankApi, categoryApi, reportApi, transactionApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveSync } from '../context/LiveSyncContext';
import { useToast } from '../context/ToastContext';
import {
  downloadBlob,
  formatCurrency,
  formatDateGroupLabel,
  formatDateTime,
  formatTimeOnly,
} from '../utils/format';
import AvatarBadge from '../components/AvatarBadge';
import EmptyState from '../components/EmptyState';
import { TableSkeleton } from '../components/Skeleton';
import TransactionDrawer from '../components/TransactionDrawer';
import TransactionModal from '../components/TransactionModal';

export default function TransactionsPage() {
  const { user } = useAuth();
  const { syncTick, lastTxId } = useLiveSync();
  const toast = useToast();
  const outlet = useOutletContext() || {};
  const currency = user?.currency || 'INR';
  const [searchParams, setSearchParams] = useSearchParams();

  const [type, setType] = useState(searchParams.get('type') || 'all');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [bankAccountId, setBankAccountId] = useState(searchParams.get('bankAccountId') || '');
  const [categoryId, setCategoryId] = useState('');
  const [viewMode, setViewMode] = useState('timeline'); // timeline | table

  const [transactions, setTransactions] = useState([]);
  const [totals, setTotals] = useState({ credit: 0, debit: 0 });
  const [banks, setBanks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [drawerTx, setDrawerTx] = useState(null);

  const loadReferenceData = useCallback(async () => {
    try {
      const [bankRes, catRes] = await Promise.all([bankApi.list(), categoryApi.list()]);
      setBanks(bankRes.banks || []);
      setCategories(catRes.categories || []);
    } catch {
      // ignore
    }
  }, []);

  const loadTransactions = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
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
      if (!silent) setError(err.response?.data?.error || 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [type, search, startDate, endDate, bankAccountId, categoryId]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    loadTransactions(false);
  }, [loadTransactions, outlet.refreshToken]);

  useEffect(() => {
    if (syncTick > 0) {
      loadTransactions(true);
    }
  }, [syncTick, loadTransactions]);

  const handleExport = async (kind) => {
    const filterParams = {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      type: type !== 'all' ? type : undefined,
      bankAccountId: bankAccountId || undefined,
    };
    try {
      if (kind === 'pdf') {
        const blob = await reportApi.exportPdf(filterParams);
        downloadBlob(blob, 'cashcue-statement.pdf');
        toast.success('Exported PDF statement');
      } else if (kind === 'excel') {
        const blob = await reportApi.exportExcel(filterParams);
        downloadBlob(blob, 'cashcue-transactions.xlsx');
        toast.success('Exported Excel (.xlsx)');
      } else {
        const blob = await reportApi.exportCsv(filterParams);
        downloadBlob(blob, 'cashcue-transactions.csv');
        toast.success('Exported CSV');
      }
    } catch {
      toast.error(`Failed to export ${kind.toUpperCase()}`);
    }
  };

  const groupedTransactions = useMemo(() => {
    const groups = [];
    const map = new Map();
    for (const tx of transactions) {
      const label = formatDateGroupLabel(tx.transactionDate);
      if (!map.has(label)) {
        const entry = { label, items: [], credit: 0, debit: 0 };
        map.set(label, entry);
        groups.push(entry);
      }
      const g = map.get(label);
      g.items.push(tx);
      if (tx.type === 'credit') g.credit += Number(tx.amount || 0);
      else g.debit += Number(tx.amount || 0);
    }
    return groups;
  }, [transactions]);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Delete this transaction?')) return;
    try {
      await transactionApi.remove(id);
      toast.success('Transaction deleted');
      loadTransactions();
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to delete transaction';
      setError(msg);
      toast.error(msg);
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

  const netFiltered = Number(totals.credit || 0) - Number(totals.debit || 0);

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">Transaction Ledger</h1>
          <p className="page-subtitle">
            Search, filter, inspect receipts, and manage auto-detected or manual transactions
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={() => handleExport('pdf')}>
            <FileText size={14} />
            <span>PDF</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={() => handleExport('excel')}>
            <FileSpreadsheet size={14} />
            <span>Excel</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={() => handleExport('csv')}>
            <Download size={14} />
            <span>CSV</span>
          </button>
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${viewMode === 'timeline' ? 'active' : ''}`}
              onClick={() => setViewMode('timeline')}
            >
              <LayoutList size={15} />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              <Table2 size={15} />
              <span>Table</span>
            </button>
          </div>
          <button
            type="button"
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
      </div>

      <div className="kpi-grid animate-in">
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Filtered Inflow</div>
          <div className="kpi-value text-credit">+{formatCurrency(totals.credit, currency)}</div>
        </div>
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Filtered Outflow</div>
          <div className="kpi-value text-debit">-{formatCurrency(totals.debit, currency)}</div>
        </div>
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Net Cashflow ({transactions.length} txns)</div>
          <div className={`kpi-value ${netFiltered >= 0 ? 'text-credit' : 'text-debit'}`}>
            {formatCurrency(netFiltered, currency)}
          </div>
        </div>
      </div>

      <div className="card animate-in" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 14 }}>
          <div className="tabs">
            {['all', 'credit', 'debit'].map((t) => (
              <button
                key={t}
                type="button"
                className={`tab-btn ${type === t ? 'active' : ''}`}
                onClick={() => setType(t)}
              >
                {t === 'all' ? 'All' : t === 'credit' ? 'Credits' : 'Debits'}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 38 }}
              placeholder="Search merchant, bank, UPI reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end' }}>
          <div style={{ flex: '1 1 150px' }}>
            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700 }}>From</label>
            <input
              type="date"
              className="input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div style={{ flex: '1 1 150px' }}>
            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700 }}>To</label>
            <input
              type="date"
              className="input"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div style={{ flex: '1 1 170px' }}>
            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700 }}>Bank Account</label>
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
            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700 }}>Category</label>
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
          <button type="button" className="btn" onClick={clearFilters}>
            <RotateCcw size={15} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card">
          <TableSkeleton rows={6} />
        </div>
      ) : transactions.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ArrowLeftRight}
            title="No matching transactions"
            subtitle="Try adjusting your date, bank, or category filters, or record a new transaction."
          />
        </div>
      ) : viewMode === 'timeline' ? (
        <div className="cc-scroll" style={{ maxHeight: 'calc(100vh - 340px)', minHeight: 300, paddingRight: 6 }}>
          {groupedTransactions.map((group) => (
            <div className="tx-date-group animate-in" key={group.label}>
              <div className="tx-date-header">
                <span>{group.label}</span>
                <span className="mono" style={{ display: 'flex', gap: 12 }}>
                  {group.credit > 0 && (
                    <span className="text-credit">+{formatCurrency(group.credit, currency)}</span>
                  )}
                  {group.debit > 0 && (
                    <span className="text-debit">-{formatCurrency(group.debit, currency)}</span>
                  )}
                </span>
              </div>

              <div className="tx-feed-list">
                {group.items.map((tx) => {
                  const isCredit = tx.type === 'credit';
                  return (
                    <div
                      key={tx.id}
                      className={`tx-row ${lastTxId && tx.id === lastTxId ? 'tx-live-flash' : ''}`}
                      onClick={() => setDrawerTx(tx)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 13, minWidth: 0 }}>
                        <AvatarBadge
                          name={tx.counterparty || tx.bankName}
                          type={tx.type}
                          color={tx.categoryColor}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                              {tx.counterparty || tx.bankName}
                            </span>
                            {tx.source === 'notification' ? (
                              <span className="badge badge-cyan" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                                AUTO
                              </span>
                            ) : (
                              <span className="badge badge-neutral" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                                MANUAL
                              </span>
                            )}
                            <span
                              className="badge"
                              style={{
                                background: `${tx.categoryColor}20`,
                                color: tx.categoryColor,
                                fontSize: '0.68rem',
                                padding: '2px 8px',
                              }}
                            >
                              {tx.categoryName}
                            </span>
                          </div>

                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                            {tx.bankName} {tx.accountNumberMasked} • {formatTimeOnly(tx.transactionDate)}
                            {tx.upiReference ? ` • UTR ${tx.upiReference}` : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
                        <div
                          className={`display-font tabular ${isCredit ? 'text-credit' : 'text-debit'}`}
                          style={{ fontWeight: 700, fontSize: '1.04rem', textAlign: 'right' }}
                        >
                          {isCredit ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </div>

                        <div className="tx-row-actions">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTx(tx);
                              setModalOpen(true);
                            }}
                            title="Edit"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={(e) => handleDelete(e, tx.id)}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card animate-in">
          <div className="table-wrap cc-scroll" style={{ maxHeight: 'calc(100vh - 340px)', minHeight: 300 }}>
            <table>
              <thead>
                <tr>
                  <th>Counterparty</th>
                  <th>Bank &amp; Account</th>
                  <th>Category</th>
                  <th>Date &amp; Time</th>
                  <th>UPI Ref</th>
                  <th>Source</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} className="clickable" onClick={() => setDrawerTx(tx)}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                        <AvatarBadge name={tx.counterparty || tx.bankName} type={tx.type} color={tx.categoryColor} />
                        <div>
                          <div style={{ fontWeight: 700 }}>{tx.counterparty || tx.bankName}</div>
                          {tx.description && (
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              {tx.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{tx.bankName}</div>
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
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
                    <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                      {formatDateTime(tx.transactionDate)}
                    </td>
                    <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {tx.upiReference || '-'}
                    </td>
                    <td>
                      <span className={`badge ${tx.source === 'notification' ? 'badge-cyan' : 'badge-neutral'}`}>
                        {tx.source === 'notification' ? 'AUTO' : 'MANUAL'}
                      </span>
                    </td>
                    <td
                      style={{ textAlign: 'right', fontWeight: 800, whiteSpace: 'nowrap' }}
                      className={`tabular ${tx.type === 'credit' ? 'text-credit' : 'text-debit'}`}
                    >
                      {tx.type === 'credit' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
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
                        type="button"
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
        </div>
      )}

      <TransactionDrawer
        tx={drawerTx}
        categories={categories}
        currency={currency}
        onClose={() => setDrawerTx(null)}
        onUpdated={(updated) => {
          setDrawerTx(updated);
          loadTransactions();
        }}
        onEdit={(txToEdit) => {
          setDrawerTx(null);
          setEditingTx(txToEdit);
          setModalOpen(true);
        }}
        onDeleted={() => loadTransactions()}
      />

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
