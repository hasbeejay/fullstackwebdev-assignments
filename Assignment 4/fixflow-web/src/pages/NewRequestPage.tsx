import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Send } from 'lucide-react';
import { ApiError } from '../api/client';
import { fixflowApi } from '../api/fixflowApi';
import { useToast } from '../context/ToastContext';
import type { Category, Priority } from '../types/fixflow';
import { ALL_PRIORITIES } from '../utils/format';

export function NewRequestPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [building, setBuilding] = useState('');
  const [room, setRoom] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fixflowApi
      .listCategories()
      .then((cats) => {
        setCategories(cats);
        if (cats.length > 0) setCategoryId(cats[0].id);
      })
      .catch(() => setError('Could not load active categories.'));
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await fixflowApi.createRequest({
        title: title.trim(),
        description: description.trim(),
        categoryId: Number(categoryId),
        building: building.trim(),
        room: room.trim(),
        priority,
      });
      showToast(`Request #${created.id} submitted!`);
      navigate(`/requests/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.details.join(' • '));
      } else {
        setError('Failed to submit maintenance request.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 740 }}>
      <Link
        to="/requests"
        className="btn btn-ghost btn-sm"
        style={{ marginBottom: 12 }}
      >
        <ArrowLeft size={15} />
        Back to Requests
      </Link>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ fontSize: 18 }}>
              Submit Maintenance Request
            </h2>
            <p className="card-subtitle">
              Provide clear location and symptom details so dispatch can assign
              the right technician.
            </p>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid">
          <label className="field form-full">
            <span className="field-label">Issue Title (5–100 characters)</span>
            <input
              type="text"
              className="input"
              placeholder="e.g. Projector will not turn on in Hall 3"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={5}
              maxLength={100}
              required
            />
          </label>

          <label className="field">
            <span className="field-label">Category</span>
            <select
              className="select"
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              required
            >
              {categories.length === 0 && <option value="">Loading...</option>}
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Priority</span>
            <select
              className="select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
            >
              {ALL_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Building (2–80 characters)</span>
            <input
              type="text"
              className="input"
              placeholder="e.g. Main Academic Block"
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
          </label>

          <label className="field">
            <span className="field-label">Room / Area (1–30 characters)</span>
            <input
              type="text"
              className="input"
              placeholder="e.g. Hall 3"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              minLength={1}
              maxLength={30}
              required
            />
          </label>

          <label className="field form-full">
            <span className="field-label">
              Detailed Description (20–1000 characters)
            </span>
            <textarea
              className="textarea"
              placeholder="Describe what happened, when it started, and any safety concerns..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              minLength={20}
              maxLength={1000}
              required
            />
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {description.trim().length} / 1000 characters (minimum 20)
            </span>
          </label>

          <div
            className="form-full flex-row"
            style={{ justifyContent: 'flex-end', marginTop: 6 }}
          >
            <Link to="/requests" className="btn btn-secondary">
              Cancel
            </Link>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              <Send size={15} />
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
