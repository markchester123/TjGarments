import { useState } from 'react';
import useAuth from '../../hooks/useAuth';
import useFetch from '../../hooks/useFetch';
import { getCustomer } from '../../api/customerApi';
import { updateAccount } from '../../api/authApi';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import Alert from '../../components/common/Alert';
import { ROLE_LABELS } from '../../utils/constants';

const Line = ({ label, value }) => (
  <div className="summary-line"><span className="muted">{label}</span><span>{value || '—'}</span></div>
);

// "My Account": the logged-in user's own account information. Used by every role
// (admin, staff, production staff and customer).
export default function Account() {
  const { user, updateSessionUser } = useAuth();
  const isCustomer = user.role === 'customer';
  // customers also have a customer profile (address, contact no. ...)
  const { data: customer } = useFetch(() => (isCustomer && user.customer_id ? getCustomer(user.customer_id) : Promise.resolve(null)), [user.customer_id]);
  const [showEdit, setShowEdit] = useState(false);
  const [form, setForm] = useState({ firstname: user.firstname || '', lastname: user.lastname || '', username: user.username || '', password: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const initials = `${user.firstname?.[0] || ''}${user.lastname?.[0] || ''}`.toUpperCase();
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const openEdit = () => {
    setForm({ firstname: user.firstname || '', lastname: user.lastname || '', username: user.username || '', password: '' });
    setError('');
    setShowEdit(true);
  };

  const save = async () => {
    setError('');
    if (!form.firstname.trim()) return setError('First name is required.');
    if (!form.username.trim()) return setError('Username is required.');
    if (form.password && form.password.length < 6) return setError('Password must be at least 6 characters.');
    setBusy(true);
    try {
      const result = await updateAccount({ user_id: user.user_id, ...form });
      updateSessionUser(result.user);
      setShowEdit(false);
      setMessage('Account details updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="My Account"
        subtitle="Your account information."
        actions={<button className="btn orange" onClick={openEdit}>Edit account</button>}
      />

      <Alert type="success">{message}</Alert>

      <div className="card">
        <div className="account-head">
          <div className="account-avatar">{initials}</div>
          <div>
            <strong style={{ fontSize: 18 }}>{user.firstname} {user.lastname}</strong>
            <div><span className="role-chip">{ROLE_LABELS[user.role]}</span></div>
          </div>
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Account details</h3>
          <Line label="First name" value={user.firstname} />
          <Line label="Last name" value={user.lastname} />
          <Line label="Username" value={user.username} />
          <Line label="Role" value={ROLE_LABELS[user.role]} />
          {user.role === 'production' && <Line label="Department" value={user.department} />}
          <Line label="Account status" value={user.is_active === false ? 'Disabled' : 'Active'} />
        </div>

        {isCustomer && (
          <div className="card">
            <h3>Customer information</h3>
            {customer ? (
              <>
                <Line label="Name" value={customer.name} />
                <Line label="Type" value={customer.customer_type} />
                <Line label="Address" value={customer.address} />
                <Line label="Contact no." value={customer.contact_no} />
                <Line label="Facebook" value={customer.fb_name} />
                <Line label="Email" value={customer.email} />
              </>
            ) : (
              <div className="muted">Loading…</div>
            )}
          </div>
        )}
      </div>

      {showEdit && (
        <Modal
          title="Edit account"
          onClose={() => setShowEdit(false)}
          footer={<><button className="btn ghost" onClick={() => setShowEdit(false)}>Cancel</button><button className="btn green" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></>}
        >
          <Alert type="error">{error}</Alert>
          <div className="form-grid">
            <div className="field"><label>First name</label><input className="input" value={form.firstname} onChange={set('firstname')} /></div>
            <div className="field"><label>Last name</label><input className="input" value={form.lastname} onChange={set('lastname')} /></div>
            <div className="field"><label>Username</label><input className="input" value={form.username} onChange={set('username')} /></div>
            <div className="field"><label>New password</label><input className="input" type="password" value={form.password} onChange={set('password')} placeholder="Leave blank to keep current password" /></div>
          </div>
        </Modal>
      )}
    </>
  );
}
