import { useMemo, useState } from 'react';
import useFetch from '../../../hooks/useFetch';
import { getMaterials, addMaterial, stockIn, stockOut, getStockInHistory, getUsageHistory, deleteMaterial } from '../../../api/inventoryApi';
import PageHeader from '../../../components/common/PageHeader';
import StatCard from '../../../components/common/StatCard';
import SearchBar from '../../../components/common/SearchBar';
import StatusBadge from '../../../components/common/StatusBadge';
import ProgressBar from '../../../components/common/ProgressBar';
import Modal from '../../../components/common/Modal';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import { formatDate, todayISO } from '../../../utils/dateHelpers';
import useAuth from '../../../hooks/useAuth';

// Feature 5: stock goes down automatically when production logs materials used
// (see Production page). When a material reaches its reorder level it is flagged here.
export default function Inventory() {
  const { data: materials, loading, error, reload } = useFetch(() => getMaterials(), []);
  const { data: history, reload: reloadHistory } = useFetch(() => getStockInHistory(), []);
  const { data: usage, reload: reloadUsage } = useFetch(() => getUsageHistory(), []);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [modal, setModal] = useState(null); // 'stockin' | 'stockout' | 'add' | null
  const [form, setForm] = useState({});
  const [modalError, setModalError] = useState('');
  const [msg, setMsg] = useState('');
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const isLow = (m) => m.qty_on_hand <= m.reorder_level;

  const shown = useMemo(() => {
    if (!materials) return [];
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (filter === 'Low stock' && !isLow(m)) return false;
      if (filter === 'In stock' && isLow(m)) return false;
      return !q || m.material_name.toLowerCase().includes(q);
    });
  }, [materials, search, filter]);

  if (loading || error) return <Loader loading={loading} error={error} />;

  const lowCount = materials.filter(isLow).length;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const openModal = (type, preset = {}) => { setModal(type); setForm(preset); setModalError(''); };

  const submit = async () => {
    setModalError('');
    if (modal === 'stockin') {
      if (!form.material_id) return setModalError('Choose a material.');
      if (!(Number(form.qty_added) > 0)) return setModalError('Enter a quantity greater than 0.');
    }
    if (modal === 'stockout') {
      if (!form.material_id) return setModalError('Choose a material.');
      if (!(Number(form.qty_used) > 0)) return setModalError('Enter a quantity greater than 0.');
    }
    try {
      if (modal === 'stockin') {
        await stockIn(form);
        setMsg('Stock added.');
      } else if (modal === 'stockout') {
        await stockOut(form);
        setMsg('Used material deducted.');
      } else {
        await addMaterial(form);
        setMsg('Material added.');
      }
      setModal(null);
      reload();
      reloadHistory();
      reloadUsage();
    } catch (err) {
      setModalError(err.message);
    }
  };

  const removeMaterial = async (material) => {
    if (!window.confirm(`Delete "${material.material_name}" and all its stock history?`)) return;
    try {
      await deleteMaterial(material.material_id);
      setMsg(`${material.material_name} deleted.`);
      reload();
      reloadHistory();
      reloadUsage();
    } catch (err) {
      setMsg(`Delete failed: ${err.message}`);
    }
  };

  const handleDelete = async (material) => {
    if (!confirm(`Delete ${material.material_name}?`)) return;
    try {
      await deleteMaterial(material.material_id);
      setMsg('Material deleted.');
      reload();
      reloadHistory();
      reloadUsage();
    } catch (err) {
      setModalError(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Inventory"
        subtitle="Track materials and keep stock ready for production."
        actions={
          isAdmin ? (
            <>
              <button className="btn ghost" onClick={() => openModal('add', { unit: 'pcs' })}>+ New material</button>
              <button className="btn orange" onClick={() => openModal('stockin', { date_received: todayISO() })}>+ Stock in</button>
              <button className="btn ghost" onClick={() => openModal('stockout')}>− Deduct used</button>
            </>
          ) : null
        }
      />

      <div className="grid stats">
        <StatCard label="Total materials" value={materials.length} hint="Items tracked" tone="navy" />
        <StatCard label="Low stock" value={lowCount} hint="At or below reorder level" tone="red" />
        <StatCard label="Well stocked" value={materials.length - lowCount} hint="Above reorder level" tone="green" />
      </div>

      {lowCount > 0 && (
        <Alert type="warn">
          Please buy more: {materials.filter(isLow).map((m) => m.material_name).join(', ')}.
        </Alert>
      )}
      <Alert type="success">{msg}</Alert>

      <SearchBar value={search} onChange={setSearch} placeholder="Search materials…" />
      <div className="pills">
        {['All', 'Low stock', 'In stock'].map((f) => (
          <button key={f} className={`pill ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Material</th><th className="num">In stock</th><th className="num">Reorder level</th><th style={{ minWidth: 140 }}>Stock level</th><th>Status</th><th /></tr></thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={6} className="empty">No materials found.</td></tr>}
              {shown.map((m) => (
                <tr key={m.material_id}>
                  <td className="bold">{m.material_name}</td>
                  <td className={`num ${isLow(m) ? 'red-text' : 'bold'}`}>{m.qty_on_hand} {m.unit}</td>
                  <td className="num">{m.reorder_level} {m.unit}</td>
                  <td><ProgressBar value={m.qty_on_hand} max={Math.max(m.reorder_level * 2, m.qty_on_hand, 1)} tone={isLow(m) ? 'red' : 'green'} /></td>
                  <td><StatusBadge status={isLow(m) ? 'Reorder' : 'In stock'} /></td>
                  <td>
                    {isAdmin && (
                      <>
                        <button className="btn small ghost" onClick={() => openModal('stockin', { material_id: m.material_id, date_received: todayISO() })}>+ Stock in</button>
                        {' '}
                        <button className="btn small ghost" onClick={() => openModal('stockout', { material_id: m.material_id })}>− Deduct</button>
                        {' '}
                        <button className="btn small red" onClick={() => removeMaterial(m)}>Delete</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Recent stock-in</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Material</th><th className="num">Quantity</th><th>Supplier</th></tr></thead>
            <tbody>
              {(history || []).length === 0 && <tr><td colSpan={4} className="empty">No stock-in records yet.</td></tr>}
              {(history || []).map((s) => (
                <tr key={s.stock_in_id}><td>{formatDate(s.date_received)}</td><td>{s.material_name}</td><td className="num">+{s.qty_added}</td><td>{s.supplier || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Recent material usage</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Material</th><th className="num">Quantity used</th><th>Order</th></tr></thead>
            <tbody>
              {(usage || []).length === 0 && <tr><td colSpan={4} className="empty">No material usage records yet.</td></tr>}
              {(usage || []).map((u) => (
                <tr key={u.usage_id}>
                  <td>{formatDate(u.usage_date)}</td>
                  <td>{u.material_name}</td>
                  <td className="num red-text">-{u.qty_used} {u.unit || ''}</td>
                  <td>{u.order_id ? `#${u.order_id}` : 'Manual'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <Modal
          title={modal === 'stockin' ? 'Stock in (restock)' : modal === 'stockout' ? 'Deduct used material' : 'New material'}
          onClose={() => setModal(null)}
          footer={<><button className="btn ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn green" onClick={submit}>Save</button></>}
        >
          <Alert type="error">{modalError}</Alert>
          {modal === 'stockin' ? (
            <>
              <div className="field">
                <label>Material</label>
                <select className="input" value={form.material_id || ''} onChange={set('material_id')}>
                  <option value="">Choose…</option>
                  {materials.map((m) => <option key={m.material_id} value={m.material_id}>{m.material_name}</option>)}
                </select>
              </div>
              <div className="form-grid">
                <div className="field"><label>Quantity received</label><input className="input" type="number" min="1" value={form.qty_added || ''} onChange={set('qty_added')} /></div>
                <div className="field"><label>Date received</label><input className="input" type="date" value={form.date_received || ''} onChange={set('date_received')} /></div>
              </div>
              <div className="field"><label>Supplier</label><input className="input" value={form.supplier || ''} onChange={set('supplier')} /></div>
            </>
          ) : modal === 'stockout' ? (
            <>
              <div className="field">
                <label>Material</label>
                <select className="input" value={form.material_id || ''} onChange={set('material_id')}>
                  <option value="">Choose…</option>
                  {materials.map((m) => <option key={m.material_id} value={m.material_id}>{m.material_name} ({m.qty_on_hand} {m.unit} left)</option>)}
                </select>
              </div>
              <div className="field"><label>Quantity used</label><input className="input" type="number" min="1" value={form.qty_used || ''} onChange={set('qty_used')} /></div>
              <div className="field"><label>Notes (optional)</label><input className="input" value={form.note || ''} onChange={set('note')} placeholder="Used for an order or damaged stock" /></div>
            </>
          ) : (
            <>
              <div className="field"><label>Material name</label><input className="input" value={form.material_name || ''} onChange={set('material_name')} /></div>
              <div className="form-grid">
                <div className="field"><label>Unit</label><input className="input" value={form.unit || ''} onChange={set('unit')} placeholder="roll, yds, pcs…" /></div>
                <div className="field"><label>Starting stock</label><input className="input" type="number" min="0" value={form.qty_on_hand || ''} onChange={set('qty_on_hand')} /></div>
                <div className="field"><label>Reorder level</label><input className="input" type="number" min="0" value={form.reorder_level || ''} onChange={set('reorder_level')} /></div>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
