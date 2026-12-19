import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { fixflowApi } from '../api/fixflowApi';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import type {
  Category,
  PaginatedRequests,
  Priority,
  RequestStatus,
} from '../types/fixflow';
import { ALL_PRIORITIES, ALL_STATUSES, formatRelativeDate, formatStatusLabel } from '../utils/format';

export function RequestsListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [status, setStatus] = useState<RequestStatus | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedRequests | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fixflowApi
      .listCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fixflowApi.listRequests({
        search: debouncedSearch,
        categoryId,
        status,
        priority,
        page,
        limit: 10,
      });
      setData(result);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load requests.',
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryId, status, priority, page]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategoryId('');
    setStatus('');
    setPriority('');
    setPage(1);
  };

  const hasFilters = Boolean(search || categoryId || status || priority);

  return (
    <>
      <div className="card">
        <div className="flex-between" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 12 }}>
          <div className="flex-row">
            <SlidersHorizontal size={16} color="var(--text-muted)" />
            <span style={{ fontWeight: 700, fontSize: 14 }}>Filter & Search</span>
          </div>
          <div className="flex-row">
            {hasFilters && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={clearFilters}
              >
                Reset Filters
              </button>
            )}
            {user?.role === 'REQUESTER' && (
              <Link to="/requests/new" className="btn btn-primary btn-sm">
                <Plus size={15} />
                New Request
              </Link>
            )}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr 1fr',
            gap: 12,
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search by title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value ? Number(e.target.value) : '');
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as RequestStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {formatStatusLabel(st)}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value as Priority | '');
              setPage(1);
            }}
          >
            <option value="">All Priorities</option>
            {ALL_PRIORITIES.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="empty-state">Loading requests...</div>
        ) : !data || data.items.length === 0 ? (
          <div className="empty-state">
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              No matching requests
            </div>
            <p style={{ fontSize: 13, marginTop: 4 }}>
              Try adjusting your search or filter criteria.
            </p>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Request</th>
                    <th>Category</th>
                    <th>Location</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((req) => (
                    <tr
                      key={req.id}
                      onClick={() => navigate(`/requests/${req.id}`)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td className="mono muted">#{req.id}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{req.title}</div>
                        <div
                          className="muted"
                          style={{
                            fontSize: 12,
                            maxWidth: 340,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {req.description}
                        </div>
                      </td>
                      <td>
                        {categoryNameById.get(req.categoryId) ??
                          `#${req.categoryId}`}
                      </td>
                      <td className="muted">
                        {req.building} · {req.room}
                      </td>
                      <td>
                        <PriorityBadge priority={req.priority} />
                      </td>
                      <td>
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="muted">{formatRelativeDate(req.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              className="flex-between"
              style={{
                padding: '14px 18px',
                borderTop: '1px solid var(--border-subtle)',
                background: 'var(--bg-subtle)',
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Showing page <strong>{data.pagination.page}</strong> of{' '}
                <strong>{Math.max(1, data.pagination.totalPages)}</strong> (
                {data.pagination.total} total)
              </span>

              <div className="flex-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} />
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
