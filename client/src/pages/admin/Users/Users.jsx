import { useState } from 'react';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getUsers, createUser, setUserActive, updateUserProfile } from '../../../api/userApi';
import PageHeader from '../../../components/common/PageHeader';
import Modal from '../../../components/common/Modal';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import { ROLE_LABELS } from '../../../utils/constants';

const EMPTY = { firstname: '', lastname: '', username: '', password: '', role: 'staff' };

// Admin only: manage the accounts of Admin, Staff and Production Staff (and enable/disable any account).
export default function Users() {
  const { user: me } = useAuth();
  const { data: users, loading, error, reload } = useFetch(() => getUsers(), []);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [modalError, setModalError] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ firstname: '', lastname: '', username: '', password: '' });

  if (loading || error) return <Loader loading={loading} error={error} />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setEdit = (k) => (e) => setEditForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    setModalError('');
    if (!form.firstname.trim() || !form.lastname.trim()) return setModalError('First and last name are required.');
    if (form.password.length < 6) return setModalError('Password must be at least 6 characters.');
    try {
      await createUser(form);
      setShow(false); setForm(EMPTY);
      setMsg({ type: 'success', text: 'User created.' });
      reload();
    } catch (err) {
      setModalError(err.message);
    }
  };

  const openEdit = (u) => {
    setEditing(u);
    setEditForm({ firstname: u.firstname || '', lastname: u.lastname || '', username: u.username || '', password: '' });
    setModalError('');
  };

  const saveEdit = async () => {
    setModalError('');
    if (!editForm.firstname.trim()) return setModalError('First name is required.');
    if (!editForm.username.trim()) return setModalError('Username is required.');
    if (editForm.password && editForm.password.length < 6) return setModalError('Password must be at least 6 characters.');
    try {
      await updateUserProfile(editing.user_id, editForm);
      setEditing(null);
      setMsg({ type: 'success', text: 'Account updated.' });
      reload();
    } catch (err) {
      setModalError(err.message);
    }
  };

  const toggle = async (u) => {
    try {
      await setUserActive(u.user_id, !u.is_active);
      reload();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Manage who can log in and what they can access."
        actions={<button className="btn orange" onClick={() => { setShow(true); setModalError(''); }}>+ Add user</button>}
      />
      <Alert type={msg.type || 'info'}>{msg.text}</Alert>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Department</th><th>Status</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.user_id}>
                  <td className="bold">{u.firstname} {u.lastname}</td>
                  <td>{u.username}</td>
                  <td>{ROLE_LABELS[u.role]}</td>
                  <td>{u.department || '—'}</td>
                  <td><span className={`badge ${u.is_active ? 'b-paid' : 'b-unpaid'}`}>{u.is_active ? 'Active' : 'Disabled'}</span></td>
                  <td>
                    <div className="actions">
                      <button className="btn small ghost" onClick={() => openEdit(u)}>Edit</button>
                      {u.user_id !== me.user_id && (
                        <button className="btn small ghost" onClick={() => toggle(u)}>{u.is_active ? 'Disable' : 'Enable'}</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <Modal
          title="Add user"
          onClose={() => setShow(false)}
          footer={<><button className="btn ghost" onClick={() => setShow(false)}>Cancel</button><button className="btn green" onClick={save}>Create user</button></>}
        >
          <Alert type="error">{modalError}</Alert>
          <div className="form-grid">
            <div className="field"><label>First name</label><input className="input" value={form.firstname} onChange={set('firstname')} /></div>
            <div className="field"><label>Last name</label><input className="input" value={form.lastname} onChange={set('lastname')} /></div>
            <div className="field"><label>Username</label><input className="input" value={form.username} onChange={set('username')} /></div>
            <div className="field"><label>Password</label><input className="input" type="password" value={form.password} onChange={set('password')} /></div>
            <div className="field">
              <label>Role</label>
              <select className="input" value={form.role} onChange={set('role')}>
                {['admin', 'staff', 'production'].map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </div>
          </div>
          <div className="muted" style={{ fontSize: 12 }}>Customers create their own accounts from the Register page.</div>
        </Modal>
      )}

      {editing && (
        <Modal
          title="Edit account"
          onClose={() => setEditing(null)}
          footer={<><button className="btn ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn green" onClick={saveEdit}>Save changes</button></>}
        >
          <Alert type="error">{modalError}</Alert>
          <div className="form-grid">
            <div className="field"><label>First name</label><input className="input" value={editForm.firstname} onChange={setEdit('firstname')} /></div>
            <div className="field"><label>Last name</label><input className="input" value={editForm.lastname} onChange={setEdit('lastname')} /></div>
            <div className="field"><label>Username</label><input className="input" value={editForm.username} onChange={setEdit('username')} /></div>
            <div className="field"><label>New password</label><input className="input" type="password" value={editForm.password} onChange={setEdit('password')} placeholder="Leave blank to keep current password" /></div>
          </div>
        </Modal>
      )}
    </>
  );
}
