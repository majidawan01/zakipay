import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../lib/theme';
import Icon from './Icon';
import ps from '../i18n/ps';
import './AppShell.css';

export function BrandMark({ size = 34 }) {
  return (
    <span className="brand-mark" dir="ltr">
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false">
        <rect width="40" height="40" rx="9" fill="#2e7d5b" />
        <text x="20" y="29" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="26" fill="#fff">Z</text>
      </svg>
      <span className="brand-name">{ps.app.name}</span>
    </span>
  );
}

// Sun/moon button: switches the logged-in app between the light and the dark look.
function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={ps.theme.dark}
      title={dark ? ps.theme.light : ps.theme.dark}
      data-testid="theme-toggle"
    >
      <Icon name={dark ? 'sun' : 'moon'} size={20} />
    </button>
  );
}

function navItemsFor(user) {
  const items = [
    { to: '/', label: ps.nav.newReceipt, icon: 'receiptPlus', end: true },
    { to: '/history', label: ps.nav.history, icon: 'history' },
  ];
  if (user?.role === 'admin') items.push({ to: '/users', label: ps.nav.users, icon: 'users' });
  return items;
}

function usePageName() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  if (pathname === '/') return params.get('reissue') ? ps.pages.reissue.title : ps.nav.newReceipt;
  if (pathname.startsWith('/history')) return ps.nav.history;
  if (pathname.startsWith('/users')) return ps.nav.users;
  if (pathname.startsWith('/receipts/')) return ps.nav.receipt;
  return '';
}

// Persistent sidebar on the right (RTL). Below 900px it becomes a drawer opened from the header.
export default function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  // The drawer belongs to the page it was opened on: changing page closes it.
  const [openOn, setOpenOn] = useState(null);
  const open = openOn === location.key;
  const setOpen = (value) => setOpenOn(value ? location.key : null);
  const pageName = usePageName();
  const menuButton = useRef(null);
  const firstLink = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    firstLink.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpenOn(null);
        menuButton.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const items = navItemsFor(user);

  return (
    <div className={`app-shell ${open ? 'drawer-open' : ''}`} dir="rtl" lang="ps">
      <aside id="app-sidebar" className="app-sidebar" aria-label={ps.nav.mainNav}>
        <div className="sidebar-top">
          <NavLink to="/" className="sidebar-brand" aria-label={ps.app.name}>
            <BrandMark />
          </NavLink>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => { setOpen(false); menuButton.current?.focus(); }}
            aria-label={ps.nav.menuClose}
          >
            <Icon name="close" />
          </button>
        </div>

        <nav className="sidebar-nav">
          {items.map((item, i) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              ref={i === 0 ? firstLink : undefined}
              className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
            >
              <Icon name={item.icon} size={22} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="sidebar-user-info">
            <span className="avatar" aria-hidden="true">{(user?.name || '?').trim().charAt(0)}</span>
            <div className="sidebar-user-text">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role"><span className="role-chip">{ps.user.roles[user?.role] || user?.role}</span></div>
            </div>
          </div>
          <button type="button" className="ui-btn ui-btn-secondary ui-btn-block logout-btn" onClick={logout}>
            <Icon name="logout" size={18} />
            <span>{ps.user.logout}</span>
          </button>
        </div>
      </aside>

      <button
        type="button"
        className="drawer-backdrop"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />

      <div className="app-main-col">
        <header className="app-header">
          <button
            ref={menuButton}
            type="button"
            className="menu-button"
            onClick={() => setOpen(true)}
            aria-label={ps.nav.menuOpen}
            aria-controls="app-sidebar"
            aria-expanded={open}
          >
            <Icon name="menu" size={22} />
          </button>
          <span className="header-brand"><BrandMark size={28} /></span>
          <nav className="breadcrumb" aria-label="breadcrumb">
            <span className="breadcrumb-root">{ps.app.name}</span>
            <span className="breadcrumb-sep" aria-hidden="true">/</span>
            <span className="breadcrumb-current" aria-current="page">{pageName}</span>
          </nav>
          <ThemeToggle />
        </header>

        <main className="app-content">
          {/* Keyed by page: each page change fades/slides in (off with reduced motion). */}
          <div className="page-enter" key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
