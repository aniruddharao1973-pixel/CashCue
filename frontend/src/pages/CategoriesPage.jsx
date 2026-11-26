import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Tag, Trash2, X } from 'lucide-react';
import { categoryApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/format';

export default function CategoriesPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'INR';

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', color: '#6366f1', icon: 'tag', keywords: '' });

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await categoryApi.list();
      setCategories(res.categories || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openModal = (cat = null) => {
    setEditing(cat);
    setForm(
      cat
        ? {
            name: cat.name,
            color: cat.color,
            icon: cat.icon || 'tag',
            keywords: (cat.keywords || []).join(', '),
          }
        : { name: '', color: '#6366f1', icon: 'tag', keywords: '' }
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await categoryApi.update(editing.id, form);
      } else {
        await categoryApi.create(form);
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save category');
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Delete custom category "${cat.name}"?`)) return;
    try {
      await categoryApi.remove(cat.id);
      loadCategories();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not delete category');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Expense Categories</h1>
          <p className="page-subtitle">
            10 default categories plus custom categories with automatic keyword detection
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => openModal(null)}>
          <Plus size={16} />
          <span>Add Custom Category</span>
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card">Loading categories...</div>
      ) : (
        <div className="grid-3">
          {categories.map((cat) => (
            <div className="card" key={cat.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: `${cat.color}22`,
                      color: cat.color,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <Tag size={18} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700 }}>{cat.name}</div>
                    <span className="badge badge-neutral" style={{ fontSize: '0.7rem' }}>
                      {cat.isDefault ? 'Default' : 'Custom'}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button className="btn btn-sm" onClick={() => openModal(cat)} title="Edit">
                    <Edit2 size={14} />
                  </button>
                  {!cat.isDefault && (
                    <button className="btn btn-sm btn-danger" onClick={() => handleDelete(cat)} title="Delete">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: 10 }}>
                <span style={{ color: 'var(--text-muted)' }}>{cat.transactionCount} transactions</span>
                <strong>{formatCurrency(cat.totalAmount, currency)}</strong>
              </div>

              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <strong>Auto-detect keywords:</strong>{' '}
                {cat.keywords?.length ? cat.keywords.slice(0, 6).join(', ') : 'None (fallback)'}
                {cat.keywords?.length > 6 ? ` +${cat.keywords.length - 6} more` : ''}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editing ? 'Edit Category' : 'New Custom Category'}</h3>
              <button className="btn btn-sm" onClick={() => setModalOpen(false)}>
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
                <label>Badge Color</label>
                <input
                  type="color"
                  className="input"
                  style={{ height: 42, padding: 4 }}
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                />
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
