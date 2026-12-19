import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Edit3, FolderKanban, Plus, Power } from 'lucide-react';
import { ApiError } from '../api/client';
import { fixflowApi } from '../api/fixflowApi';
import { Modal } from '../components/Modal';
import { useToast } from '../context/ToastContext';
import type { Category } from '../types/fixflow';
import { formatDateTime } from '../utils/format';

export function CategoriesPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCategories(await fixflowApi.listCategories());
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load categories.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setShowModal(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing) {
        await fixflowApi.updateCategory(editing.id, {
          name: name.trim(),
          description: description.trim(),
        });
        showToast(`Category "${name.trim()}" updated`);
      } else {
        await fixflowApi.createCategory({
          name: name.trim(),
          description: description.trim(),
        });
        showToast(`Category "${name.trim()}" created`);
      }
      setShowModal(false);
      await load();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.details.join(' • ') : 'Save failed.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivate = async (cat: Category) => {
    setBusy(true);
    try {
      await fixflowApi.updateCategory(cat.id, { active: false });
      showToast(`Category "${cat.name}" deactivated`);
      await load();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.details.join(' • ') : 'Update failed.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="card">
        <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="flex-row">
            <FolderKanban size={18} color="var(--accent-primary)" />
            <div>
              <h2 className="card-title">Active Maintenance Categories</h2>
              <p className="card-subtitle">
                Manage campus service categories available for new requests.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <Plus size={15} />
            New Category
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card muted">Loading categories...</div>
      ) : (
        <div className="grid-2">
          {categories.map((cat) => (
            <div key={cat.id} className="card">
              <div className="flex-between" style={{ marginBottom: 8 }}>
                <div className="flex-row">
                  <span className="mono muted" style={{ fontSize: 12 }}>
                    #{cat.id}
                  </span>
                  <h3 className="card-title">{cat.name}</h3>
                </div>
                <span className="badge badge-resolved">ACTIVE</span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, minHeight: 38 }}>
                {cat.description}
              </p>
              <div
                className="flex-between"
                style={{
                  marginTop: 14,
                  paddingTop: 12,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <span className="muted" style={{ fontSize: 11 }}>
                  Updated {formatDateTime(cat.updatedAt)}
                </span>
                <div className="flex-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEdit(cat)}
                    disabled={busy}
                  >
                    <Edit3 size={13} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeactivate(cat)}
                    disabled={busy}
                  >
                    <Power size={13} />
                    Deactivate
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <Modal
          title={editing ? 'Edit Category' : 'Create Category'}
          subtitle="Name (3–50 chars) and description (10–300 chars)."
          onClose={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <label className="field">
              <span className="field-label">Category Name</span>
              <input
                className="input"
                placeholder="e.g. HVAC & Climate"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={3}
                maxLength={50}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Description</span>
              <textarea
                className="textarea"
                placeholder="Describe what maintenance issues belong in this category..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                minLength={10}
                maxLength={300}
                required
              />
            </label>
            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {editing ? 'Save Changes' : 'Create Category'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
