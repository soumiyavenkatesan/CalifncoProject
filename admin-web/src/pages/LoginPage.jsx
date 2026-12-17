import React, { useState } from 'react';
import { AlertCircle, Droplets, Loader2, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';

export default function LoginPage() {
  const { login, authError } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const displayError = localError || authError;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setLocalError('Please enter your Admin email address.');
      return;
    }
    if (!password || password.length < 6) {
      setLocalError('Please enter your password (at least 6 characters).');
      return;
    }

    setLocalError('');
    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
    } catch (err) {
      setLocalError(err?.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="center-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-icon">
            <Droplets size={24} />
          </div>
          <div>
            <h1 className="login-title">Califnco Admin</h1>
            <span style={{ fontSize: 12.5, color: '#64748B', fontWeight: 600 }}>
              Water Purifier Management Portal
            </span>
          </div>
        </div>

        <p className="login-sub">
          Sign in with your authorized Califnco Admin Firebase account to
          manage products, dealers, orders, and service bookings.
        </p>

        {displayError ? (
          <div className="alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{displayError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="admin-email">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              className="form-input"
              placeholder="admin@califnco.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="admin-password">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              className="form-input"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={submitting}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary btn-full"
          >
            {submitting ? (
              <>
                <Loader2 size={17} className="spin" />
                <span>Verifying Admin Access...</span>
              </>
            ) : (
              <span>Sign In to Admin Console</span>
            )}
          </button>
        </form>

        <div className="security-hint">
          <ShieldCheck size={16} color="#0284C7" style={{ flexShrink: 0 }} />
          <span>
            Access is enforced by Cloud Firestore Security Rules. Unauthorized
            customer or dealer accounts are automatically rejected.
          </span>
        </div>
      </div>
    </div>
  );
}
