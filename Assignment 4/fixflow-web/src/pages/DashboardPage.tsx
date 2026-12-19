import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  Star,
  Users,
  Wrench,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { fixflowApi } from '../api/fixflowApi';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { StatusDonutChart } from '../components/StatusDonutChart';
import { useAuth } from '../context/AuthContext';
import type { DashboardData, ServiceRequest } from '../types/fixflow';
import { formatRelativeDate } from '../utils/format';

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [recentRequests, setRecentRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [dash, list] = await Promise.all([
          fixflowApi.getDashboard(),
          fixflowApi.listRequests({ page: 1, limit: 5 }),
        ]);
        if (!cancelled) {
          setDashboard(dash);
          setRecentRequests(list.items);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load dashboard data.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <div className="card muted">Loading dashboard metrics...</div>;
  }

  if (error || !dashboard) {
    return (
      <div className="alert alert-error">
        <AlertCircle size={18} />
        <span>{error ?? 'Could not load dashboard.'}</span>
      </div>
    );
  }

  const counts = dashboard.countsByStatus;

  return (
    <>
      <div className="card" style={{ background: 'linear-gradient(120deg, #0b1120 0%, #13203b 100%)', color: '#f8fafc', borderColor: 'transparent' }}>
        <div className="flex-between" style={{ flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ fontSize: 12, color: '#5eead4', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              {user?.role} WORKSPACE
            </div>
            <h2 style={{ fontSize: 22, color: '#ffffff', marginTop: 4 }}>
              Welcome back, {user?.fullName}
            </h2>
            <p style={{ color: '#94a3b8', fontSize: 13, marginTop: 4 }}>
              {dashboard.role === 'REQUESTER' &&
                `You currently have ${dashboard.activeRequests} of 5 active maintenance requests.`}
              {dashboard.role === 'TECHNICIAN' &&
                `Your current active workload is ${dashboard.currentWorkload} of ${dashboard.capacity} concurrent jobs.`}
              {dashboard.role === 'DISPATCHER' &&
                `Monitoring ${dashboard.totalRequests} total campus requests across ${dashboard.countsByCategory.length} categories.`}
            </p>
          </div>
          <div className="flex-row">
            {user?.role === 'REQUESTER' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate('/requests/new')}
              >
                <Plus size={16} />
                New Request
              </button>
            )}
            <Link to="/requests" className="btn btn-secondary">
              View All Requests
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </div>

      {/* Role-specific KPI cards */}
      {dashboard.role === 'REQUESTER' && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Total Submitted</span>
              <div className="kpi-icon"><ClipboardList size={17} /></div>
            </div>
            <div className="kpi-value">{dashboard.totalRequests}</div>
            <div className="kpi-foot">All-time requests created</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Active Requests</span>
              <div className="kpi-icon"><Activity size={17} /></div>
            </div>
            <div className="kpi-value">{dashboard.activeRequests} / 5</div>
            <div className="kpi-foot">Open, assigned, in progress, or resolved</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Awaiting Confirmation</span>
              <div className="kpi-icon"><Clock size={17} /></div>
            </div>
            <div className="kpi-value">{counts.RESOLVED}</div>
            <div className="kpi-foot">Resolved tickets ready to close or reopen</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Feedback Given</span>
              <div className="kpi-icon"><Star size={17} /></div>
            </div>
            <div className="kpi-value">{dashboard.feedbackSubmitted}</div>
            <div className="kpi-foot">Completed ratings submitted</div>
          </div>
        </div>
      )}

      {dashboard.role === 'TECHNICIAN' && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Active Workload</span>
              <div className="kpi-icon"><Wrench size={17} /></div>
            </div>
            <div className="kpi-value">
              {dashboard.currentWorkload} / {dashboard.capacity}
            </div>
            <div className="kpi-foot">Assigned + in-progress jobs</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Assigned</span>
              <div className="kpi-icon"><Clock size={17} /></div>
            </div>
            <div className="kpi-value">{counts.ASSIGNED}</div>
            <div className="kpi-foot">Ready to start</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">In Progress</span>
              <div className="kpi-icon"><Activity size={17} /></div>
            </div>
            <div className="kpi-value">{counts.IN_PROGRESS}</div>
            <div className="kpi-foot">Currently being repaired</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Resolved / Closed</span>
              <div className="kpi-icon"><CheckCircle2 size={17} /></div>
            </div>
            <div className="kpi-value">{counts.RESOLVED + counts.CLOSED}</div>
            <div className="kpi-foot">Total completed jobs</div>
          </div>
        </div>
      )}

      {dashboard.role === 'DISPATCHER' && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Total Requests</span>
              <div className="kpi-icon"><ClipboardList size={17} /></div>
            </div>
            <div className="kpi-value">{dashboard.totalRequests}</div>
            <div className="kpi-foot">Across all campus buildings</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Needs Dispatch</span>
              <div className="kpi-icon"><Clock size={17} /></div>
            </div>
            <div className="kpi-value">{counts.OPEN}</div>
            <div className="kpi-foot">Open requests awaiting assignment</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Active Field Work</span>
              <div className="kpi-icon"><Activity size={17} /></div>
            </div>
            <div className="kpi-value">
              {counts.ASSIGNED + counts.IN_PROGRESS}
            </div>
            <div className="kpi-foot">Assigned or in progress</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Technicians</span>
              <div className="kpi-icon"><Users size={17} /></div>
            </div>
            <div className="kpi-value">
              {dashboard.workloadPerTechnician.length}
            </div>
            <div className="kpi-foot">Active campus technicians</div>
          </div>
        </div>
      )}

      {/* Status Breakdown + Dispatcher Extras */}
      <div className={dashboard.role === 'DISPATCHER' ? 'grid-2' : undefined}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Status Breakdown</h3>
              <p className="card-subtitle">Interactive distribution across the request lifecycle</p>
            </div>
          </div>
          <StatusDonutChart counts={counts} />
        </div>

        {dashboard.role === 'DISPATCHER' && (
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Technician Capacity</h3>
                <p className="card-subtitle">Max 3 concurrent active jobs per technician</p>
              </div>
              <Link to="/reports" className="btn btn-ghost btn-sm">
                Full Report
              </Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {dashboard.workloadPerTechnician.map((tech) => {
                const pct = Math.min(100, Math.round((tech.currentWorkload / 3) * 100));
                return (
                  <div
                    key={tech.technicianId}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div className="flex-between">
                      <span style={{ fontWeight: 600 }}>{tech.fullName}</span>
                      <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>
                        {tech.currentWorkload} / 3 active
                      </span>
                    </div>
                    <div
                      style={{
                        marginTop: 8,
                        height: 6,
                        background: '#e2e8f0',
                        borderRadius: 999,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background:
                            tech.currentWorkload >= 3
                              ? '#dc2626'
                              : 'var(--accent-secondary)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Recent Requests Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recent Requests</h3>
            <p className="card-subtitle">Newest requests visible to your role</p>
          </div>
          <Link to="/requests" className="btn btn-secondary btn-sm">
            Browse All
          </Link>
        </div>

        {recentRequests.length === 0 ? (
          <div className="empty-state">No service requests found yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Location</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {recentRequests.map((req) => (
                  <tr
                    key={req.id}
                    onClick={() => navigate(`/requests/${req.id}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td className="mono muted">#{req.id}</td>
                    <td style={{ fontWeight: 600 }}>{req.title}</td>
                    <td className="muted">
                      {req.building} · {req.room}
                    </td>
                    <td>
                      <PriorityBadge priority={req.priority} />
                    </td>
                    <td>
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="muted">{formatRelativeDate(req.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
