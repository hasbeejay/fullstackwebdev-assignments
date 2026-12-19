import { useEffect, useState } from 'react';
import { AlertCircle, BarChart3, Star, Users } from 'lucide-react';
import { ApiError } from '../api/client';
import { fixflowApi } from '../api/fixflowApi';
import type { Category, TechnicianReportRow } from '../types/fixflow';

export function ReportsPage() {
  const [rows, setRows] = useState<TechnicianReportRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [report, cats] = await Promise.all([
          fixflowApi.getTechnicianReports(),
          fixflowApi.listCategories(),
        ]);
        if (!cancelled) {
          setRows(report);
          setCategories(cats);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load technician reports.',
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

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  if (loading) {
    return <div className="card muted">Loading technician performance report...</div>;
  }

  if (error) {
    return (
      <div className="alert alert-error">
        <AlertCircle size={17} />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <>
      <div className="card">
        <div className="flex-row">
          <BarChart3 size={18} color="var(--accent-primary)" />
          <div>
            <h2 className="card-title">Technician Workload & Ratings</h2>
            <p className="card-subtitle">
              Live operational metrics across all campus technicians.
            </p>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Technician</th>
                <th>Supported Categories</th>
                <th>Active Workload</th>
                <th>Resolved Jobs</th>
                <th>Feedback Count</th>
                <th>Average Rating</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.technicianId}>
                  <td>
                    <div className="flex-row">
                      <Users size={15} color="var(--text-muted)" />
                      <div>
                        <div style={{ fontWeight: 600 }}>{row.fullName}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {row.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="flex-row" style={{ flexWrap: 'wrap', gap: 5 }}>
                      {row.supportedCategoryIds.map((cid) => (
                        <span key={cid} className="badge badge-closed">
                          {catMap.get(cid) ?? `#${cid}`}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        row.currentWorkload >= 3 ? 'badge-cancelled' : 'badge-assigned'
                      }`}
                    >
                      {row.currentWorkload} / 3 active
                    </span>
                  </td>
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {row.resolvedJobs}
                  </td>
                  <td className="mono">{row.feedbackCount}</td>
                  <td>
                    {row.averageRating === null ? (
                      <span className="muted">No ratings yet</span>
                    ) : (
                      <span className="flex-row" style={{ gap: 5, fontWeight: 700 }}>
                        <Star size={14} fill="#f59e0b" color="#f59e0b" />
                        {row.averageRating.toFixed(2)} / 5
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
