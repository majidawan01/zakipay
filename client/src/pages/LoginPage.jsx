import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { BrandMark } from '../components/AppShell';
import Icon from '../components/Icon';
import ps from '../i18n/ps';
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
      setError(err.error || (err.status ? ps.common.error : ps.common.networkError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page" dir="rtl" lang="ps">
      <div className="login-card">
        <div className="login-logo"><BrandMark size={44} /></div>
        <h1 className="login-title">{ps.pages.login.title}</h1>
        <p className="login-description">{ps.pages.login.description}</p>

        <form onSubmit={handleSubmit} noValidate={false}>
          <div className="login-error-area" aria-live="assertive">
            {error && (
              <div className="alert alert-error" role="alert">
                <Icon name="alert" size={18} />
                <span>{error}</span>
              </div>
            )}
          </div>
          <div className="ui-field">
            <label className="field-label-ui" htmlFor="login-username">{ps.login.username}</label>
            <input
              id="login-username"
              className="input"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              dir="ltr"
              autoComplete="username"
              required
            />
          </div>
          <div className="ui-field">
            <label className="field-label-ui" htmlFor="login-password">{ps.login.password}</label>
            <input
              id="login-password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              dir="ltr"
              autoComplete="current-password"
              required
            />
          </div>
          <button type="submit" className="ui-btn ui-btn-primary ui-btn-block login-submit" disabled={submitting}>
            {submitting ? ps.common.wait : ps.login.submit}
          </button>
        </form>
      </div>
    </div>
  );
}
