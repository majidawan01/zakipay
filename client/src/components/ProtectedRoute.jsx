import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import ps from '../i18n/ps';

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading-state" dir="rtl" lang="ps">{ps.common.loading}</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;

  return children;
}
