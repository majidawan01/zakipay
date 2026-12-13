import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import './LoginPage.css';

export default function LoginPage() {
  const { user, login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.error || 'تېروتنه وشوه');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page" dir="rtl" lang="ps">
      <div className="login-card">
        <div className="login-logo">
          <span className="login-logo-text">ZakiPay</span>
        </div>
        <h1 className="login-title">ننوتل</h1>
        <form onSubmit={handleSubmit}>
          {error && <div className="login-error">{error}</div>}
          <div className="login-field">
            <label>د کارونکي نوم</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              dir="ltr"
              autoComplete="username"
              required
            />
          </div>
          <div className="login-field">
            <label>پټنوم</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              dir="ltr"
              autoComplete="current-password"
              required
            />
          </div>
          <button type="submit" className="login-btn" disabled={submitting}>
            {submitting ? 'صبر وکړئ...' : 'ننوتل'}
          </button>
        </form>
      </div>
    </div>
  );
}
