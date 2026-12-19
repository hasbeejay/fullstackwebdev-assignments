import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Wrench } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register(fullName.trim(), email.trim(), password);
      showToast(`Account created! Welcome, ${user.fullName}`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.details.join(' • '));
      } else {
        setError('Unable to reach FixFlow API.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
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

        <div>
          <h1 style={{ fontSize: 36, lineHeight: 1.18, color: '#ffffff', maxWidth: 440 }}>
            Report campus issues in seconds.
          </h1>
          <p style={{ color: '#94a3b8', fontSize: 15, marginTop: 14, maxWidth: 420 }}>
            Create a requester account to submit maintenance tickets, track live
            technician progress, and rate completed repairs.
          </p>
        </div>

        <div style={{ fontSize: 12, color: '#64748b' }}>
          All self-registered accounts are provisioned with the Requester role.
        </div>
      </div>

      <div className="auth-panel-wrap">
        <div className="auth-card">
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Create account</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
            Register as a campus requester to submit maintenance requests.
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
              <span className="field-label">Full name</span>
              <input
                type="text"
                className="input"
                placeholder="e.g. Haseeb Jalil"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                minLength={3}
                maxLength={80}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Campus email</span>
              <input
                type="email"
                className="input"
                placeholder="you@campus.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Password</span>
              <input
                type="password"
                className="input"
                placeholder="Min 8 chars, letters & digits"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                maxLength={72}
                required
              />
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Must be 8–72 characters with at least one letter and one digit.
              </span>
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ marginTop: 4, padding: '11px 16px' }}
            >
              {submitting ? 'Creating account...' : 'Create Account'}
              <ArrowRight size={16} />
            </button>
          </form>

          <p
            style={{
              textAlign: 'center',
              marginTop: 20,
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            Already have an account?{' '}
            <Link
              to="/login"
              style={{ color: 'var(--accent-primary)', fontWeight: 600 }}
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
