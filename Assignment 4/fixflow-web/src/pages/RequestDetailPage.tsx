import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Play,
  RotateCcw,
  Star,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { fixflowApi } from '../api/fixflowApi';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { LifecycleStepper } from '../components/LifecycleStepper';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  Category,
  Priority,
  RequestDetails,
  TechnicianSummary,
} from '../types/fixflow';
import {
  ALL_PRIORITIES,
  formatDateTime,
  formatStatusLabel,
} from '../utils/format';

export function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const requestId = Number(id);
  const { user } = useAuth();
  const { showToast } = useToast();

  const [details, setDetails] = useState<RequestDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Dispatcher assign state
  const [technicians, setTechnicians] = useState<TechnicianSummary[]>([]);
  const [selectedTechId, setSelectedTechId] = useState<number | ''>('');

  // Modals
  const [showEditModal, setShowEditModal] = useState(false);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [showReopenModal, setShowReopenModal] = useState(false);

  // Edit form
  const [categories, setCategories] = useState<Category[]>([]);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCategoryId, setEditCategoryId] = useState<number>(1);
  const [editBuilding, setEditBuilding] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editPriority, setEditPriority] = useState<Priority>('MEDIUM');

  // Resolve / Reopen / Feedback inputs
  const [resolutionNote, setResolutionNote] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');

  const loadDetails = useCallback(async () => {
    if (!Number.isInteger(requestId) || requestId <= 0) {
      setError('Invalid request ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fixflowApi.getRequest(requestId);
      setDetails(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load request details.',
      );
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    if (user?.role === 'DISPATCHER' && details?.status === 'OPEN') {
      fixflowApi
        .listTechnicians()
        .then((list) => {
          setTechnicians(list);
          const eligible = list.filter((t) =>
            t.supportedCategoryIds.includes(details.categoryId),
          );
          if (eligible.length > 0) setSelectedTechId(eligible[0].id);
        })
        .catch(() => {});
    }
  }, [user?.role, details?.status, details?.categoryId]);

  const openEdit = async () => {
    if (!details) return;
    setEditTitle(details.title);
    setEditDesc(details.description);
    setEditCategoryId(details.categoryId);
    setEditBuilding(details.building);
    setEditRoom(details.room);
    setEditPriority(details.priority);
    if (categories.length === 0) {
      try {
        setCategories(await fixflowApi.listCategories());
      } catch {
        // ignore
      }
    }
    setShowEditModal(true);
  };

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    setActionBusy(true);
    try {
      await fn();
      showToast(successMsg);
      await loadDetails();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.details.join(' • ') : 'Action failed.',
        'error',
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details) return;
    await runAction(async () => {
      await fixflowApi.updateRequest(details.id, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        categoryId: editCategoryId,
        building: editBuilding.trim(),
        room: editRoom.trim(),
        priority: editPriority,
      });
      setShowEditModal(false);
    }, 'Request updated');
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details) return;
    await runAction(async () => {
      await fixflowApi.resolveRequest(details.id, resolutionNote.trim());
      setShowResolveModal(false);
      setResolutionNote('');
    }, 'Request marked as resolved');
  };

  const handleReopenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details) return;
    await runAction(async () => {
      await fixflowApi.reopenRequest(details.id, reopenReason.trim());
      setShowReopenModal(false);
      setReopenReason('');
    }, 'Request reopened and returned to dispatch');
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details) return;
    await runAction(
      () =>
        fixflowApi.submitFeedback(details.id, {
          rating,
          comment: feedbackComment.trim() || undefined,
        }),
      'Thank you! Feedback recorded.',
    );
  };

  if (loading) {
    return <div className="card muted">Loading request details...</div>;
  }

  if (error || !details) {
    return (
      <div>
        <Link to="/requests" className="btn btn-ghost btn-sm" style={{ marginBottom: 12 }}>
          <ArrowLeft size={15} />
          Back to Requests
        </Link>
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error ?? 'Request not found.'}</span>
        </div>
      </div>
    );
  }

  const isOwner = user?.role === 'REQUESTER' && details.requesterId === user.id;
  const isAssignedTech =
    user?.role === 'TECHNICIAN' && details.assignedTechnicianId === user.id;
  const isDispatcher = user?.role === 'DISPATCHER';

  return (
    <>
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <Link to="/requests" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          Back to Requests
        </Link>

        {/* Action Bar */}
        <div className="flex-row" style={{ flexWrap: 'wrap' }}>
          {isOwner && details.status === 'OPEN' && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={openEdit}
                disabled={actionBusy}
              >
                <Edit3 size={14} />
                Edit Details
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={actionBusy}
                onClick={() =>
                  runAction(
                    () => fixflowApi.cancelRequest(details.id),
                    'Request cancelled',
                  )
                }
              >
                <XCircle size={14} />
                Cancel Request
              </button>
            </>
          )}

          {isAssignedTech && details.status === 'ASSIGNED' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={actionBusy}
              onClick={() =>
                runAction(
                  () => fixflowApi.startRequest(details.id),
                  'Work started — status is now IN PROGRESS',
                )
              }
            >
              <Play size={14} />
              Start Work
            </button>
          )}

          {isAssignedTech && details.status === 'IN_PROGRESS' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={actionBusy}
              onClick={() => setShowResolveModal(true)}
            >
              <CheckCircle2 size={14} />
              Resolve Request
            </button>
          )}

          {isOwner && details.status === 'RESOLVED' && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={actionBusy}
                onClick={() => setShowReopenModal(true)}
              >
                <RotateCcw size={14} />
                Reopen
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={actionBusy}
                onClick={() =>
                  runAction(
                    () => fixflowApi.closeRequest(details.id),
                    'Request closed! You can now submit feedback.',
                  )
                }
              >
                <CheckCircle2 size={14} />
                Confirm & Close
              </button>
            </>
          )}
        </div>
      </div>

      <LifecycleStepper status={details.status} />

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left Column: Details & Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <span className="mono muted" style={{ fontSize: 13 }}>
                Request #{details.id}
              </span>
              <div className="flex-row">
                <PriorityBadge priority={details.priority} />
                <StatusBadge status={details.status} />
              </div>
            </div>

            <h2 style={{ fontSize: 21, fontWeight: 800, marginBottom: 10 }}>
              {details.title}
            </h2>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              {details.description}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 12,
                marginTop: 20,
                paddingTop: 16,
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div className="field-label">Category</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>
                  {details.category?.name ?? `#${details.categoryId}`}
                </div>
              </div>
              <div>
                <div className="field-label">Location</div>
                <div className="flex-row" style={{ fontWeight: 600, marginTop: 2, gap: 6 }}>
                  <Building2 size={14} color="var(--text-muted)" />
                  {details.building} · {details.room}
                </div>
              </div>
              <div>
                <div className="field-label">Requester</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>
                  {details.requester?.fullName ?? 'Unknown'}
                </div>
              </div>
              <div>
                <div className="field-label">Assigned Technician</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>
                  {details.assignment ? (
                    <span className="flex-row" style={{ gap: 6 }}>
                      <UserCheck size={14} color="var(--accent-primary)" />
                      {details.assignment.fullName}
                    </span>
                  ) : (
                    <span className="muted">Unassigned</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Dispatcher Assignment Panel */}
          {isDispatcher && details.status === 'OPEN' && (
            <div className="card" style={{ borderColor: '#c7d2fe', background: '#fafbff' }}>
              <h3 className="card-title">Assign Technician</h3>
              <p className="card-subtitle" style={{ marginBottom: 14 }}>
                Select an eligible technician supporting{' '}
                <strong>{details.category?.name}</strong> (max 3 active jobs).
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <select
                  className="select"
                  value={selectedTechId}
                  onChange={(e) => setSelectedTechId(Number(e.target.value))}
                >
                  {technicians.map((tech) => {
                    const supports = tech.supportedCategoryIds.includes(
                      details.categoryId,
                    );
                    const jobs = tech.activeJobs ?? tech.workload ?? 0;
                    return (
                      <option key={tech.id} value={tech.id}>
                        {tech.fullName} — {supports ? 'Eligible' : 'Not eligible'} ({jobs}/3 jobs)
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  className="btn btn-indigo"
                  disabled={!selectedTechId || actionBusy}
                  onClick={() =>
                    runAction(
                      () =>
                        fixflowApi.assignRequest(
                          details.id,
                          Number(selectedTechId),
                        ),
                      'Technician assigned!',
                    )
                  }
                >
                  <UserCheck size={15} />
                  Assign Selected Technician
                </button>
              </div>
            </div>
          )}

          {/* Resolution Note */}
          {details.resolutionNote && (
            <div className="card" style={{ borderColor: 'var(--status-resolved-border)', background: '#f0fdf4' }}>
              <div className="flex-row" style={{ marginBottom: 6 }}>
                <CheckCircle2 size={16} color="var(--success)" />
                <h3 className="card-title">Resolution Note</h3>
              </div>
              <p style={{ color: '#065f46' }}>{details.resolutionNote}</p>
            </div>
          )}

          {/* Feedback Display or Form */}
          {details.feedback ? (
            <div className="card">
              <div className="flex-between" style={{ marginBottom: 8 }}>
                <h3 className="card-title">Requester Feedback</h3>
                <div className="flex-row" style={{ gap: 3 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={16}
                      fill={star <= details.feedback!.rating ? '#f59e0b' : 'none'}
                      color={star <= details.feedback!.rating ? '#f59e0b' : '#cbd5e1'}
                    />
                  ))}
                </div>
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>
                {details.feedback.comment || 'No written comment provided.'}
              </p>
            </div>
          ) : (
            isOwner &&
            details.status === 'CLOSED' && (
              <div className="card">
                <h3 className="card-title">Rate This Repair</h3>
                <p className="card-subtitle" style={{ marginBottom: 14 }}>
                  Share your feedback on how this maintenance issue was resolved.
                </p>
                <form
                  onSubmit={handleFeedbackSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <div className="flex-row" style={{ gap: 6 }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 2,
                        }}
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          size={24}
                          fill={star <= rating ? '#f59e0b' : 'none'}
                          color={star <= rating ? '#f59e0b' : '#cbd5e1'}
                        />
                      </button>
                    ))}
                    <span className="muted" style={{ fontSize: 12, marginLeft: 6 }}>
                      {rating} / 5
                    </span>
                  </div>

                  <textarea
                    className="textarea"
                    placeholder="Optional comment about speed or quality..."
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    maxLength={500}
                  />

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={actionBusy}
                  >
                    Submit Feedback
                  </button>
                </form>
              </div>
            )
          )}
        </div>

        {/* Right Column: Chronological History */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Status Timeline</h3>
              <p className="card-subtitle">
                Chronological audit log ({details.history.length} events)
              </p>
            </div>
            <Clock size={16} color="var(--text-muted)" />
          </div>

          <div className="timeline">
            {details.history.map((item) => (
              <div key={item.id} className="timeline-item">
                <span className="timeline-dot" />
                <div className="flex-between" style={{ gap: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 13 }}>
                    {item.fromStatus
                      ? `${formatStatusLabel(item.fromStatus)} → ${formatStatusLabel(item.toStatus)}`
                      : `Created (${formatStatusLabel(item.toStatus)})`}
                  </span>
                  <span className="muted" style={{ fontSize: 11 }}>
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>
                {item.note && (
                  <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {item.note}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {showEditModal && (
        <Modal
          title="Edit Maintenance Request"
          subtitle="Only OPEN requests can be edited."
          onClose={() => setShowEditModal(false)}
        >
          <form onSubmit={handleEditSubmit} className="form-grid">
            <label className="field form-full">
              <span className="field-label">Title</span>
              <input
                className="input"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                minLength={5}
                maxLength={100}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Category</span>
              <select
                className="select"
                value={editCategoryId}
                onChange={(e) => setEditCategoryId(Number(e.target.value))}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Priority</span>
              <select
                className="select"
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as Priority)}
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Building</span>
              <input
                className="input"
                value={editBuilding}
                onChange={(e) => setEditBuilding(e.target.value)}
                minLength={2}
                maxLength={80}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Room</span>
              <input
                className="input"
                value={editRoom}
                onChange={(e) => setEditRoom(e.target.value)}
                minLength={1}
                maxLength={30}
                required
              />
            </label>
            <label className="field form-full">
              <span className="field-label">Description</span>
              <textarea
                className="textarea"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                minLength={20}
                maxLength={1000}
                required
              />
            </label>
            <div className="form-full flex-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowEditModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={actionBusy}>
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Resolve Modal */}
      {showResolveModal && (
        <Modal
          title="Resolve Request"
          subtitle="Provide a clear summary of the repair (20–1000 characters)."
          onClose={() => setShowResolveModal(false)}
        >
          <form
            onSubmit={handleResolveSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <textarea
              className="textarea"
              placeholder="e.g. Replaced the power cable and tested the projector for ten minutes."
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              minLength={20}
              maxLength={1000}
              required
            />
            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowResolveModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={actionBusy}>
                Mark Resolved
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reopen Modal */}
      {showReopenModal && (
        <Modal
          title="Reopen Request"
          subtitle="Explain why the issue needs further attention (10–500 characters)."
          onClose={() => setShowReopenModal(false)}
        >
          <form
            onSubmit={handleReopenSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <textarea
              className="textarea"
              placeholder="e.g. The projector failed again during the next lecture."
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              minLength={10}
              maxLength={500}
              required
            />
            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowReopenModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={actionBusy}>
                Reopen Request
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
