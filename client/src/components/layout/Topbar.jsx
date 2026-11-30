import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/constants';

export default function Topbar({ title, onMenu }) {
  const { user } = useAuth();
  return (
    <header className="topbar">
      <button className="menu-btn" onClick={onMenu} aria-label="Open menu">☰</button>
      <strong className="muted">{title}</strong>
      <div className="who">
        <Link to={user.role === 'customer' ? '/portal/account' : '/admin/account'} className="who-link" title="My account">{user.firstname} {user.lastname}</Link>
        <span className="role-chip">{ROLE_LABELS[user.role]}</span>
      </div>
    </header>
  );
}
