import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import Alert from '../../components/common/Alert';
import { CUSTOMER_TYPES, HOME_BY_ROLE } from '../../utils/constants';

// Customer self-registration. Creates a Customer record and a login (role = customer).
export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstname: '', lastname: '', username: '', password: '', confirm: '',
    name: '', customer_type: 'Private', contact_no: '', email: '', fb_name: '', address: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const { confirm: _c, ...data } = form;
      // customer / organization name defaults to the person's own name
      if (!data.name.trim()) data.name = `${data.firstname} ${data.lastname}`;
      const u = await register(data);
      navigate(HOME_BY_ROLE[u.role], { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card wide">
        <div className="auth-brand">
          <div className="brand-name">TJ<span>GARMENTS</span></div>
          <div className="brand-tag">Create a customer account</div>
        </div>
        <Alert type="error">{error}</Alert>
        <form onSubmit={submit}>
          <div className="form-grid">
            <div className="field"><label>First name</label><input className="input" value={form.firstname} onChange={set('firstname')} required /></div>
            <div className="field"><label>Last name</label><input className="input" value={form.lastname} onChange={set('lastname')} required /></div>
            <div className="field"><label>Username</label><input className="input" value={form.username} onChange={set('username')} required /></div>
            <div className="field"><label>Contact number</label><input className="input" value={form.contact_no} onChange={set('contact_no')} required /></div>
            <div className="field"><label>Password</label><input className="input" type="password" value={form.password} onChange={set('password')} required /></div>
            <div className="field"><label>Confirm password</label><input className="input" type="password" value={form.confirm} onChange={set('confirm')} required /></div>
            <div className="field"><label>Customer / organization name</label><input className="input" value={form.name} onChange={set('name')} placeholder="Leave blank to use your name" /></div>
            <div className="field">
              <label>Customer type</label>
              <select className="input" value={form.customer_type} onChange={set('customer_type')}>
                {CUSTOMER_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="field"><label>Email</label><input className="input" type="email" value={form.email} onChange={set('email')} /></div>
            <div className="field"><label>Facebook name</label><input className="input" value={form.fb_name} onChange={set('fb_name')} /></div>
          </div>
          <div className="field"><label>Address</label><input className="input" value={form.address} onChange={set('address')} /></div>
          <button className="btn orange" style={{ width: '100%' }} disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        </form>
        <p className="muted" style={{ textAlign: 'center', marginTop: 14 }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
