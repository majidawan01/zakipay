import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import Icon from '../components/Icon';
import LoginArt, { PatternLayer, FormCornerPattern } from '../components/LoginArt';
import ps from '../i18n/ps';
import { LEAVE_MS, usePrefersReducedMotion } from '../lib/motion';
import './LoginPage.css';

function LoginLogo({ light = false }) {
  return (
    <span className={`login-logo-mark ${light ? 'is-light' : ''}`} dir="ltr">
      <svg viewBox="0 0 40 40" width="42" height="42" aria-hidden="true" focusable="false">
        <rect width="40" height="40" rx="9" fill={light ? '#ffffff' : '#2e7d5b'} />
        <text x="20" y="29" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="26" fill={light ? '#1a5c40' : '#ffffff'}>Z</text>
      </svg>
      <span className="login-logo-name">{ps.app.name}</span>
    </span>
  );
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const reduced = usePrefersReducedMotion();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | submitting | success
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [year] = useState(() => new Date().getFullYear());
  const passwordRef = useRef(null);

  // Already signed in when the page opened: go straight in, as before.
  if (user && phase === 'idle') return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (phase !== 'idle') return;
    setError('');
    setPhase('submitting');
    try {
      await login(username, password);
      setPhase('success');
      // A short fade-out, then into the app (immediately with reduced motion).
      setTimeout(() => navigate('/', { replace: true }), reduced ? 0 : LEAVE_MS);
    } catch (err) {
      setError(err.error || (err.status ? ps.common.error : ps.common.networkError));
      setPhase('idle');
      setShaking(true);
      // Back to the password field, ready to try again (the error is announced by aria-live).
      requestAnimationFrame(() => passwordRef.current?.select());
    }
  };

  const updateCapsLock = (e) => {
    if (typeof e.getModifierState === 'function') setCapsLock(e.getModifierState('CapsLock'));
  };

  const submitting = phase === 'submitting';
  const success = phase === 'success';
  const stagger = (i) => ({ '--i': i });

  return (
    <div
      className={`login-page ${reduced ? 'reduce-motion' : ''} ${success ? 'is-leaving' : ''}`}
      dir="rtl"
      lang="ps"
      data-testid="login-page"
    >
      {/* In RTL the first column is on the right: the form. The brand panel is on the left. */}
      <main className="login-form-side">
        <FormCornerPattern />
        <div
          className={`login-card ${shaking ? 'is-shaking' : ''}`}
          data-testid="login-card"
          onAnimationEnd={(e) => { if (e.animationName === 'login-shake') setShaking(false); }}
        >
          <div className="enter" style={stagger(0)}><LoginLogo /></div>
          <h1 className="login-title enter" style={stagger(1)}>{ps.pages.login.title}</h1>
          <p className="login-description enter" style={stagger(2)}>{ps.pages.login.description}</p>

          <form onSubmit={handleSubmit} className="login-form" aria-busy={submitting || undefined}>
            <div className="login-error-area" aria-live="assertive">
              {error && (
                <div className="alert alert-error login-error" role="alert">
                  <Icon name="alert" size={18} />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="login-field enter" style={stagger(3)}>
              <label className="login-label" htmlFor="login-username">{ps.login.username}</label>
              <div className="login-input-wrap">
                <span className="login-input-icon"><Icon name="user" size={18} /></span>
                <input
                  id="login-username"
                  className="login-input"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  dir="ltr"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  disabled={success}
                />
              </div>
            </div>

            <div className="login-field enter" style={stagger(4)}>
              <label className="login-label" htmlFor="login-password">{ps.login.password}</label>
              <div className="login-input-wrap has-toggle">
                <span className="login-input-icon"><Icon name="lock" size={18} /></span>
                <input
                  ref={passwordRef}
                  id="login-password"
                  className="login-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={updateCapsLock}
                  onKeyUp={updateCapsLock}
                  onBlur={() => setCapsLock(false)}
                  dir="ltr"
                  autoComplete="current-password"
                  aria-describedby={capsLock ? 'login-caps' : undefined}
                  required
                  disabled={success}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-controls="login-password"
                  aria-label={showPassword ? ps.login.hidePassword : ps.login.showPassword}
                  title={showPassword ? ps.login.hidePassword : ps.login.showPassword}
                >
                  <Icon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
                </button>
              </div>
              {capsLock && (
                <div id="login-caps" className="caps-warning" role="status">
                  <Icon name="alert" size={16} />
                  <span>{ps.login.capsLock}</span>
                </div>
              )}
            </div>

            <div className="enter" style={stagger(5)}>
              <button
                type="submit"
                className={`login-submit ${success ? 'is-success' : ''}`}
                disabled={submitting || success}
                aria-busy={submitting || undefined}
              >
                {submitting && <span className="spinner" data-testid="login-spinner" aria-hidden="true" />}
                {success && <Icon name="check" size={18} />}
                <span>{submitting ? ps.common.wait : success ? ps.login.signedIn : ps.login.submit}</span>
              </button>
            </div>
          </form>
        </div>
        <footer className="login-footer" dir="ltr" lang="en">© {year} ZakiPay</footer>
      </main>

      <aside className="login-brand" aria-label={ps.app.name}>
        <PatternLayer />
        <LoginArt />
        <div className="login-brand-text">
          <LoginLogo light />
          <p className="login-tagline">{ps.login.tagline}</p>
          <p className="login-tagline-en" dir="ltr" lang="en">{ps.login.taglineEn}</p>
        </div>
      </aside>
    </div>
  );
}
