import { useMemo, useState } from 'react';
import useFetch from '../../../hooks/useFetch';
import { getCustomers, createCustomer } from '../../../api/customerApi';
import PageHeader from '../../../components/common/PageHeader';
import StatCard from '../../../components/common/StatCard';
import SearchBar from '../../../components/common/SearchBar';
import StatusBadge from '../../../components/common/StatusBadge';
import Modal from '../../../components/common/Modal';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import { formatPeso } from '../../../utils/formatPeso';
import { CUSTOMER_TYPES } from '../../../utils/constants';

const EMPTY = { name: '', customer_type: 'Private', address: '', contact_no: '', fb_name: '', email: '', username: '', password: '' };

export default function Customers() {
  const { data: customers, loading, error, reload } = useFetch(() => getCustomers(), []);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [modalError, setModalError] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const shown = useMemo(() => {
    if (!customers) return [];
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (filter === 'With balance' && c.account !== 'Has balance') return false;
      if (filter === 'Fully paid' && c.account !== 'Fully paid') return false;
      return !q || c.name.toLowerCase().includes(q) || (c.contact_no || '').includes(q);
    });
  }, [customers, search, filter]);

  if (loading || error) return <Loader loading={loading} error={error} />;

  const withBalance = customers.filter((c) => c.account === 'Has balance');
  const receivable = customers.reduce((s, c) => s + c.balance, 0);
  const top = [...customers].sort((a, b) => b.total_billed - a.total_billed)[0];
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    setModalError('');
    setSaving(true);
    try {
      await createCustomer(form);
      setShow(false); setForm(EMPTY); setMsg('Customer added.');
      reload();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="View customer orders, payments and outstanding balances."
        actions={<button className="btn orange" onClick={() => { setShow(true); setModalError(''); }}>+ Add customer</button>}
      />

      <div className="grid stats">
        <StatCard label="Total customers" value={customers.length} hint="With at least one order" tone="navy" />
        <StatCard label="With balance" value={withBalance.length} hint="Customers who still owe" tone="orange" />
        <StatCard label="Receivable" value={formatPeso(receivable)} hint="Total balance to collect" tone="red" />
        <StatCard label="Top customer" value={<span style={{ fontSize: 18 }}>{top?.name || '—'}</span>} hint={top ? formatPeso(top.total_billed) : ''} tone="orange" />
      </div>

      <Alert type="success">{msg}</Alert>
      <SearchBar value={search} onChange={setSearch} placeholder="Search customers by name or contact number…" />
      <div className="pills">
        {['All', 'With balance', 'Fully paid'].map((f) => (
          <button key={f} className={`pill ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Customer</th><th>Type</th><th>Contact</th><th className="num">Orders</th><th className="num">Pieces</th><th className="num">Total billed</th><th className="num">Paid</th><th className="num">Balance</th><th>Account</th></tr>
            </thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={9} className="empty">No customers found.</td></tr>}
              {shown.map((c) => (
                <tr key={c.customer_id}>
                  <td className="bold">{c.name}</td>
                  <td>{c.customer_type}</td>
                  <td>{c.contact_no || '—'}</td>
                  <td className="num">{c.orders}</td>
                  <td className="num">{c.pieces}</td>
                  <td className="num">{formatPeso(c.total_billed)}</td>
                  <td className="num">{formatPeso(c.paid)}</td>
                  <td className={`num ${c.balance > 0 ? 'red-text' : ''}`}>{formatPeso(c.balance)}</td>
                  <td><StatusBadge status={c.account === '—' ? '' : c.account} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <Modal
          title="Add customer"
          onClose={() => setShow(false)}
          footer={<><button className="btn ghost" onClick={() => setShow(false)}>Cancel</button><button className="btn green" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save customer'}</button></>}
        >
          <Alert type="error">{modalError}</Alert>
          <div className="field"><label>Name (person or organization)</label><input className="input" value={form.name} onChange={set('name')} /></div>
          <div className="form-grid">
            <div className="field">
              <label>Customer type</label>
              <select className="input" value={form.customer_type} onChange={set('customer_type')}>
                {CUSTOMER_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="field"><label>Contact number</label><input className="input" value={form.contact_no} onChange={set('contact_no')} /></div>
            <div className="field"><label>Facebook name</label><input className="input" value={form.fb_name} onChange={set('fb_name')} /></div>
            <div className="field"><label>Email</label><input className="input" type="email" value={form.email} onChange={set('email')} /></div>
            <div className="field"><label>Username</label><input className="input" autoComplete="off" value={form.username} onChange={set('username')} required /></div>
            <div className="field"><label>Password (at least 6 characters)</label><input className="input" type="password" autoComplete="new-password" minLength={6} value={form.password} onChange={set('password')} required /></div>
          </div>
          <div className="field" style={{ marginBottom: 0 }}><label>Address</label><input className="input" value={form.address} onChange={set('address')} /></div>
        </Modal>
      )}
    </>
  );
}
