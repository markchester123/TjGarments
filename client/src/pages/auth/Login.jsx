import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import Alert from '../../components/common/Alert';
import { HOME_BY_ROLE } from '../../utils/constants';
import { USE_MOCK } from '../../api/axios';

const DEMO = [
  ['Admin', 'admin', 'admin123'],
  ['Staff', 'staff', 'staff123'],
  ['Production Staff', 'production', 'prod123'],
  ['Customer', 'customer', 'cust123'],
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(username.trim(), password);
      navigate(HOME_BY_ROLE[u.role], { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-name">TJ<span>GARMENTS</span></div>
          <div className="brand-tag">Pioneer in Making Quality Shirts</div>
        </div>
        <h2 style={{ marginBottom: 14 }}>Sign in</h2>
        <Alert type="error">{error}</Alert>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="username">Username</label>
            <input id="username" className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button className="btn orange" style={{ width: '100%' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="muted" style={{ textAlign: 'center', marginTop: 14 }}>
          New customer? <Link to="/register">Create an account</Link>
        </p>

        {USE_MOCK && (
          <div className="demo-box">
            <strong>Demo accounts</strong> (click to fill in)
            {DEMO.map(([label, u, p]) => (
              <div key={u}>
                <button type="button" onClick={() => { setUsername(u); setPassword(p); }}>
                  {label}: <code>{u}</code> / <code>{p}</code>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
