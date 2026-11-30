import { NavLink } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { MENU_BY_ROLE } from '../../utils/constants';

// The links shown depend on the logged-in user's role (see MENU_BY_ROLE in utils/constants.js)
export default function Sidebar({ open, onNavigate }) {
  const { user, logout } = useAuth();
  const links = MENU_BY_ROLE[user.role] || [];

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="brand">
        <div className="brand-name">TJ<span>GARMENTS</span></div>
        <div className="brand-tag">Pioneer in Making Quality Shirts</div>
      </div>
      <nav className="nav">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} onClick={onNavigate} className={({ isActive }) => (isActive ? 'active' : '')}>
            {l.label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-foot">
        <button className="btn-logout" onClick={logout}>Log out</button>
      </div>
    </aside>
  );
}
