import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Wrench } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  {
    role: 'Requester',
    name: 'Amina Khan',
    email: 'amina.requester@fixflow.test',
    note: 'Submit, edit, close & rate requests',
  },
  {
    role: 'Technician',
    name: 'Usman Tariq',
    email: 'usman.tech@fixflow.test',
    note: 'Start & resolve assigned jobs',
  },
  {
    role: 'Dispatcher',
    name: 'Nadia Malik',
    email: 'nadia.dispatcher@fixflow.test',
    note: 'Assign technicians, categories & reports',
  },
];

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(email.trim(), password);
      showToast(`Welcome back, ${loggedIn.fullName}`);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.details.join(' • '));
      } else {
        setError('Unable to reach FixFlow API. Is the backend running on port 3000?');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Passw0rd1');
    setError(null);
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div className="auth-grid-overlay" />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div className="flex-row" style={{ gap: 12 }}>
            <div className="brand-mark">
              <Wrench size={19} />
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>FixFlow</div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                Campus Maintenance & Service Dispatch
              </div>
            </div>
          </div>

          <h1
            style={{
              fontSize: 40,
              lineHeight: 1.12,
              color: '#ffffff',
              marginTop: 48,
              maxWidth: 470,
            }}
          >
            Every campus repair, tracked from report to resolution.
          </h1>
          <p
            style={{
              color: '#94a3b8',
              fontSize: 15,
              marginTop: 16,
              maxWidth: 440,
            }}
          >
            Streamlined intake for requesters, intelligent workload-aware
            dispatch, and transparent lifecycle tracking with verified feedback.
          </p>
        </div>

        <div className="auth-preview-card">
          <div className="flex-between" style={{ marginBottom: 10 }}>
            <span className="mono" style={{ fontSize: 11, color: '#5eead4', fontWeight: 700 }}>
              LIVE WORKFLOW PREVIEW · #104
            </span>
            <span className="badge badge-resolved">RESOLVED</span>
          </div>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#ffffff' }}>
            Projector lamp replacement — Main Academic Block · Hall 3
          </div>
          <div
            className="flex-row"
            style={{ marginTop: 12, gap: 8, flexWrap: 'wrap', fontSize: 11, color: '#cbd5e1' }}
          >
            <span className="badge badge-open">1. OPEN</span>
            <span>→</span>
            <span className="badge badge-assigned">2. ASSIGNED</span>
            <span>→</span>
            <span className="badge badge-in_progress">3. IN PROGRESS</span>
            <span>→</span>
            <span className="badge badge-resolved">4. RESOLVED</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, position: 'relative', zIndex: 1 }}>
          {[
            'Role-scoped dashboards for Requesters, Technicians & Dispatchers',
            'Real-time PostgreSQL-backed status transitions & audit history',
            'Technician capacity & category eligibility enforcement',
          ].map((point) => (
            <div
              key={point}
              className="flex-row"
              style={{ color: '#cbd5e1', fontSize: 13 }}
            >
              <CheckCircle2 size={16} color="#14b8a6" />
              <span>{point}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="auth-panel-wrap">
        <div className="auth-card">
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Sign in to FixFlow</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
            Enter your credentials or pick a seeded demo account below.
          </p>

          {error && (
            <div className="alert alert-error" style={{ marginTop: 16 }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 20 }}
          >
            <label className="field">
              <span className="field-label">Email address</span>
              <input
                type="email"
                className="input"
                placeholder="you@fixflow.test"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </label>

            <label className="field">
              <span className="field-label">Password</span>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ marginTop: 4, padding: '11px 16px' }}
            >
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight size={16} />
            </button>
          </form>

          <div
            style={{
              marginTop: 22,
              paddingTop: 18,
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <div className="flex-between">
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--text-muted)',
                }}
              >
                Quick-fill Demo Accounts
              </span>
              <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Passw0rd1
              </span>
            </div>

            <div className="demo-chip-grid">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="demo-chip"
                  onClick={() => fillDemo(acc.email)}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{acc.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {acc.note}
                    </div>
                  </div>
                  <span className="badge badge-assigned">{acc.role}</span>
                </button>
              ))}
            </div>
          </div>

          <p
            style={{
              textAlign: 'center',
              marginTop: 20,
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            New campus member?{' '}
            <Link
              to="/register"
              style={{ color: 'var(--accent-primary)', fontWeight: 600 }}
            >
              Create requester account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
