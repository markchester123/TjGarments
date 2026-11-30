import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { HOME_BY_ROLE } from '../utils/constants';

// Role-based access control (frontend side).
//   <ProtectedRoute roles={['admin', 'staff']} />
// - not logged in           -> go to /login
// - logged in, wrong role   -> go to that role's home page
// NOTE: this only hides pages. The real security must also be enforced by the backend.
export default function ProtectedRoute({ roles }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME_BY_ROLE[user.role] || '/login'} replace />;
  return <Outlet />;
}
