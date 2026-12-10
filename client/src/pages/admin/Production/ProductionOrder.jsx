import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getProductionOrder, transferPieces } from '../../../api/productionApi';
import { getMaterials } from '../../../api/inventoryApi';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import { DEPARTMENTS } from '../../../utils/constants';
import { NOT_STARTED, deptLabel, previousDept } from '../../../utils/production';
import { formatShortDate, dueState } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';
import { formatPeso } from '../../../utils/formatPeso';

const NO_MATERIAL = { material_id: '', qty_used: '' };

// Update page for one order. Production staff record a transfer (the previous department is
// deducted automatically). The admin opens the same page but it is view-only.
export default function ProductionOrder() {
  const { id } = useParams();
  const { user } = useAuth();
  const canUpdate = user.role === 'production';
  const { data: o, loading, error, reload } = useFetch(() => getProductionOrder(id), [id]);
  const { data: materials, reload: reloadMaterials } = useFetch(() => (canUpdate ? getMaterials() : Promise.resolve([])), [canUpdate]);

  const [to, setTo] = useState('');
  const [qty, setQty] = useState('');
  const [showMaterials, setShowMaterials] = useState(false);
  const [used, setUsed] = useState([NO_MATERIAL]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading || error) return <Loader loading={loading} error={error} />;

  const code = orderCode(o.order_id);
  const sourceOf = (d) => (previousDept(d) ? o.dept[previousDept(d)] : o.not_started);
  // default receiving department: the first one that has pieces waiting in the department before it
  const receiving = to || DEPARTMENTS.find((d) => sourceOf(d) > 0) || DEPARTMENTS[0];
  const from = previousDept(receiving);
  const fromLabel = from ? deptLabel(from) : NOT_STARTED;
  const available = sourceOf(receiving);
  const pcs = Math.max(0, Math.floor(Number(qty) || 0));
  const tooMany = pcs > available;
  const valid = pcs > 0 && !tooMany;

  // live preview of the counts after the transfer
  const rows = [{ key: NOT_STARTED, label: NOT_STARTED, now: o.not_started }, ...DEPARTMENTS.map((d) => ({ key: d, label: deptLabel(d), now: o.dept[d] }))];
  const preview = rows.map((r) => {
    let after = r.now;
    if (valid && r.key === (from || NOT_STARTED)) after -= pcs;
    if (valid && r.key === receiving) after += pcs;
    return { ...r, after, changed: valid && (r.key === (from || NOT_STARTED) || r.key === receiving) };
  });
  const totalAfter = preview.reduce((n, r) => n + r.after, 0);
  const design = o.design;
  const designBlocked = canUpdate && o.status !== 'Completed' && (!design || design.approval_status !== 'Approved');
  const requiredPayment = Number(o.total_amount) * 0.5;
  const paymentBlocked = canUpdate && Number(o.total_amount) > 0 && Number(o.paid) + 0.005 < requiredPayment;
  const paymentShortfall = Math.max(requiredPayment - Number(o.paid), 0);

  const save = async () => {
    setFormError('');
    setMsg({ type: '', text: '' });

    if (showMaterials) {
      for (const row of used) {
        if (row.material_id && !(Number(row.qty_used) > 0)) {
          setFormError('Enter a quantity for each material used.');
          return;
        }
        if (!row.material_id && Number(row.qty_used) > 0) {
          setFormError('Choose a material for each quantity entered.');
          return;
        }
      }
    }

    setBusy(true);
    try {
      const res = await transferPieces(o.order_id, {
        to: receiving,
        qty: pcs,
        updated_by: user.user_id,
        materials: used.filter((u) => u.material_id && Number(u.qty_used) > 0),
      });
      const low = res.low_stock?.length ? ` Low stock: ${res.low_stock.join(', ')}.` : '';
      setMsg({ type: res.low_stock?.length ? 'warn' : 'success', text: `${pcs} pcs moved from ${res.from === NOT_STARTED ? NOT_STARTED : deptLabel(res.from)} to ${deptLabel(res.to)}.${low}` });
      setQty('');
      setTo('');
      setUsed([NO_MATERIAL]);
      setShowMaterials(false);
      reload();
      reloadMaterials();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setUsedAt = (i, patch) => setUsed(used.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <>
      <div className="crumb-row">
        <Link className="crumb" to="/admin/production">‹ Production orders</Link>
        <Link className="btn small ghost" to={`/admin/orders/${o.order_id}/job-order`}>View job order</Link>
      </div>
      <h1 className="order-title">Order {code}</h1>

      <div className="card info-strip">
        <div><span>Customer</span><strong>{o.customer_name}</strong></div>
        <div><span>Item</span><strong>{o.item_summary}</strong></div>
        <div><span>Order quantity</span><strong>{o.total_qty} pcs</strong></div>
        <div><span>Due date</span><strong className={dueState(o) === 'overdue' ? 'red-text' : ''}>{formatShortDate(o.due_date)}</strong></div>
      </div>

      <Alert type={msg.type || 'info'}>{msg.text}</Alert>
      <Alert type="warn">
        {designBlocked && (design
          ? `Design v${design.version_no} is "${design.approval_status}". Production cannot continue until the customer approves it.`
          : 'No layout has been uploaded yet. Upload a design and get the customer approval first.')}
      </Alert>
      <Alert type="error" style={{ display: paymentBlocked ? 'block' : 'none' }}>
        {paymentBlocked && `At least 50% payment is required before proceeding. ${formatPeso(paymentShortfall)} still unpaid.`}
      </Alert>

      <div className="transfer-grid">
        <div className="card">
          <h3>{canUpdate ? 'Department transfer preview' : 'Pieces per department'}</h3>
          <p className="prod-sub" style={{ margin: '-6px 0 12px' }}>
            {canUpdate ? 'Both departments update together, so pieces are never counted twice.' : 'Current number of pieces in each department.'}
          </p>
          <table className="preview-table">
            <thead><tr><th>Department</th><th className="num">In progress</th></tr></thead>
            <tbody>
              {preview.map((r) => (
                <tr key={r.key} className={r.changed ? 'hl' : ''}>
                  <td>{r.label}</td>
                  <td className="num">{r.after} pcs</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="order-total">
            <strong>Order total</strong>
            <span className={totalAfter === o.total_qty ? 'green-text' : 'red-text'}>
              {o.total_qty} pcs → {totalAfter} pcs • {totalAfter === o.total_qty ? 'Unchanged' : 'Mismatch'}
            </span>
          </div>
        </div>

        {canUpdate ? (
          <div className="card transfer-form">
            <h3>Update receiving department</h3>
            <p className="prod-sub" style={{ margin: '-6px 0 12px' }}>The previous department is deducted automatically.</p>
            <Alert type="error">{formError}</Alert>

            <div className="field">
              <label>Receiving department</label>
              <select className="input" value={receiving} onChange={(e) => { setTo(e.target.value); setFormError(''); }}>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{deptLabel(d)}</option>)}
              </select>
            </div>

            <div className="field">
              <label>Pieces received (add to {deptLabel(receiving)})</label>
              <div className="pcs-input">
                <input className="input" type="number" min="1" max={available} placeholder="0" value={qty} onChange={(e) => { setQty(e.target.value); setFormError(''); }} />
                <span>pcs</span>
              </div>
              <div className={tooMany ? 'red-text note-line' : 'note-blue'}>
                {tooMany ? `Only ${available} pcs available in ${fromLabel}.` : `Auto-deduct from ${fromLabel} • ${available} pcs available`}
              </div>
            </div>

            <div className="deduct-box">{fromLabel}: - {valid ? pcs : 0} pcs</div>

            {!showMaterials ? (
              <button type="button" className="btn small ghost" onClick={() => setShowMaterials(true)}>+ Materials used (optional)</button>
            ) : (
              <div className="field">
                <label>Materials used (stock is deducted automatically)</label>
                {used.map((u, i) => (
                  <div key={i} className="row-between" style={{ marginBottom: 6, flexWrap: 'nowrap' }}>
                    <select className="input" value={u.material_id} onChange={(e) => setUsedAt(i, { material_id: e.target.value })}>
                      <option value="">Choose material…</option>
                      {(materials || []).map((m) => <option key={m.material_id} value={m.material_id}>{m.material_name} ({m.qty_on_hand} {m.unit} left)</option>)}
                    </select>
                    <input className="input" style={{ width: 90 }} type="number" min="0" placeholder="Qty" value={u.qty_used} onChange={(e) => setUsedAt(i, { qty_used: e.target.value })} />
                  </div>
                ))}
                <button type="button" className="btn small ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setUsed([...used, NO_MATERIAL])}>+ Add material</button>
              </div>
            )}

            <button className="btn orange block" style={{ marginTop: 14 }} onClick={save} disabled={busy || !valid || paymentBlocked}>{busy ? 'Saving…' : 'Save transfer'}</button>
          </div>
        ) : (
          <div className="card">
            <h3>View only</h3>
            <p className="prod-sub" style={{ margin: '-6px 0 12px' }}>Production counts are recorded by production staff. You can review the current department counts here.</p>
            <div className="summary-line"><span className="muted">Order status</span><strong>{o.status}</strong></div>
            <div className="summary-line"><span className="muted">Ready for release</span><strong>{o.dept.Ready} of {o.total_qty} pcs</strong></div>
            <div className="summary-line"><span className="muted">Latest design</span><strong>{design ? `v${design.version_no} · ${design.approval_status}` : 'Not uploaded'}</strong></div>
          </div>
        )}
      </div>
    </>
  );
}
