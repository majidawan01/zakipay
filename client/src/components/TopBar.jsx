import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import './TopBar.css';

export default function TopBar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <nav className="top-bar" dir="rtl">
      <div className="top-bar-left">
        <Link to="/" className="top-bar-brand">ZakiPay</Link>
        <Link to="/history" className="top-bar-link">تاریخچه</Link>
        {user.role === 'admin' && (
          <Link to="/users" className="top-bar-link">کارونکي</Link>
        )}
      </div>
      <div className="top-bar-right">
        <span className="top-bar-user">{user.name}</span>
        <button className="top-bar-btn" onClick={logout}>وتل</button>
      </div>
    </nav>
  );
}
