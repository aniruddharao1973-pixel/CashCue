import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Tag, Trash2, X } from 'lucide-react';
import { categoryApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveSync } from '../context/LiveSyncContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';
import { CardSkeleton } from '../components/Skeleton';

const COLOR_PRESETS = [
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#f59e0b',
  '#f97316',
  '#ec4899',
  '#ef4444',
];

export default function CategoriesPage() {
  const { user } = useAuth();
  const { syncTick } = useLiveSync();
  const toast = useToast();
  const currency = user?.currency || 'INR';

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', color: '#10b981', icon: 'tag', keywords: '' });

  const loadCategories = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await categoryApi.list();
      setCategories(res.categories || []);
    } catch (err) {
      if (!silent) setError(err.response?.data?.error || 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories(false);
  }, [loadCategories]);

  useEffect(() => {
    if (syncTick > 0) loadCategories(true);
  }, [syncTick, loadCategories]);

  const openModal = (cat = null) => {
    setEditing(cat);
    setForm(
      cat
        ? {
            name: cat.name,
            color: cat.color || '#10b981',
            icon: cat.icon || 'tag',
            keywords: (cat.keywords || []).join(', '),
          }
        : { name: '', color: '#10b981', icon: 'tag', keywords: '' }
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await categoryApi.update(editing.id, form);
        toast.success('Category updated');
      } else {
        await categoryApi.create(form);
        toast.success('Custom category added');
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not save category';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Delete custom category "${cat.name}"?`)) return;
    try {
      await categoryApi.remove(cat.id);
      toast.success(`Deleted "${cat.name}"`);
      loadCategories();
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not delete category';
      setError(msg);
      toast.error(msg);
    }
  };

  const maxSpend = Math.max(1, ...categories.map((c) => Number(c.totalAmount || 0)));
  const totalCategorized = categories.reduce((sum, c) => sum + Number(c.totalAmount || 0), 0);
  const customCount = categories.filter((c) => !c.isDefault).length;

  return (
    <div>
      <div className="page-header animate-in">
        <div>
          <h1 className="page-title">Smart Categories</h1>
          <p className="page-subtitle">
            Whole-word keyword rules for instant merchant classification across web &amp; mobile
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openModal(null)}>
          <Plus size={16} />
          <span>Add Custom Category</span>
        </button>
      </div>

      <div className="kpi-grid animate-in">
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Active Rulesets</div>
          <div className="kpi-value">{categories.length}</div>
        </div>
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Custom Buckets</div>
          <div className="kpi-value text-credit">{customCount}</div>
        </div>
        <div className="card" style={{ padding: '16px 20px' }}>
          <div className="kpi-label">Categorized Volume</div>
          <div className="kpi-value">{formatCurrency(totalCategorized, currency)}</div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <CardSkeleton count={6} />
      ) : (
        <div className="grid-3">
          {categories.map((cat, idx) => {
            const pct = Math.min(100, Math.round((Number(cat.totalAmount || 0) / maxSpend) * 100));
            return (
              <div
                className={`card card-interactive animate-in stagger-${(idx % 6) + 1}`}
                key={cat.id}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                    <div
                      className="kpi-icon-box"
                      style={{
                        background: `${cat.color}22`,
                        color: cat.color,
                      }}
                    >
                      <Tag size={18} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{cat.name}</div>
                      <span
                        className={`badge ${cat.isDefault ? 'badge-neutral' : 'badge-primary'}`}
                        style={{ fontSize: '0.66rem', padding: '2px 7px', marginTop: 2 }}
                      >
                        {cat.isDefault ? 'Default' : 'Custom'}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button type="button" className="btn btn-sm" onClick={() => openModal(cat)} title="Edit">
                      <Edit2 size={13} />
                    </button>
                    {!cat.isDefault && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDelete(cat)}
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    {cat.transactionCount} txn{cat.transactionCount === 1 ? '' : 's'}
                  </span>
                  <strong className="display-font tabular" style={{ fontSize: '1.1rem' }}>
                    {formatCurrency(cat.totalAmount, currency)}
                  </strong>
                </div>

                <div className="progress-track" style={{ marginBottom: 14 }}>
                  <div className="progress-fill" style={{ width: `${pct}%`, background: cat.color }} />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {(cat.keywords || []).length === 0 ? (
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      Fallback bucket for unmatched alerts
                    </span>
                  ) : (
                    <>
                      {cat.keywords.slice(0, 5).map((kw) => (
                        <span
                          key={kw}
                          className="badge badge-neutral"
                          style={{ fontSize: '0.68rem', padding: '2px 8px' }}
                        >
                          {kw}
                        </span>
                      ))}
                      {cat.keywords.length > 5 && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', alignSelf: 'center' }}>
                          +{cat.keywords.length - 5} more
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editing ? 'Edit Category' : 'Create Custom Category'}</h3>
              <button type="button" className="btn btn-sm" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="field">
                <label>Category Name</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  disabled={editing?.isDefault}
                  placeholder="e.g. Subscriptions, Education"
                  required
                />
              </div>

              <div className="field">
                <label>Accent Color</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setForm({ ...form, color: hex })}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: hex,
                        border: form.color.toLowerCase() === hex ? '3px solid var(--text)' : '2px solid transparent',
                        cursor: 'pointer',
                      }}
                      aria-label={`Color ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    style={{
                      width: 34,
                      height: 30,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </div>
              </div>

              <div className="field">
                <label>Auto-Detection Keywords (comma-separated)</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={form.keywords}
                  onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                  placeholder="e.g. udemy, coursera, books"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
