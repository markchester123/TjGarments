import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getCustomers } from '../../../api/customerApi';
import { getProducts } from '../../../api/productApi';
import { createOrder } from '../../../api/orderApi';
import PageHeader from '../../../components/common/PageHeader';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import ItemsEditor from '../../../components/orders/ItemsEditor';
import { ORDER_CHANNELS, PAYMENT_TERMS, PAYMENT_METHODS, LEAD_TIME_DAYS } from '../../../utils/constants';
import { daysFromNow, leadTimeWarning } from '../../../utils/dateHelpers';
import { newItem, itemsToPayload, itemsTotal, sizesTotal } from '../../../utils/orderItems';
import { formatPeso } from '../../../utils/formatPeso';

// Staff books an order (walk-in, call, Facebook, email).
export default function NewOrder() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: customers, loading: l1, error: e1 } = useFetch(() => getCustomers(), []);
  const { data: products, loading: l2, error: e2 } = useFetch(() => getProducts(), []);

  const [form, setForm] = useState({
    customer_id: '', order_channel: 'Walk-in', payment_terms: 'Cash', po_number: '',
    due_date: daysFromNow(LEAD_TIME_DAYS), notes: '', down_payment: '', payment_method: 'Cash',
  });
  const [items, setItems] = useState([newItem()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (l1 || l2 || e1 || e2) return <Loader loading={l1 || l2} error={e1 || e2} />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const customer = customers.find((c) => String(c.customer_id) === String(form.customer_id));
  const needsPO = form.payment_terms === 'Credit' || customer?.customer_type === 'Government';
  const warning = leadTimeWarning(form.due_date); // feature 2
  const total = itemsTotal(items, products);
  const down = Number(form.down_payment) || 0;
  const downExceedsTotal = total > 0 && down > total;

  const setDownPayment = (e) => {
    setForm((f) => ({ ...f, down_payment: e.target.value }));
    setError('');
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const payload = itemsToPayload(items);
    if (!form.customer_id) return setError('Please choose a customer.');
    if (payload.length === 0) return setError('Add at least one product with a quantity.');
    if (items.some((i) => sizesTotal(i) > 0 && sizesTotal(i) !== Number(i.quantity))) return setError('The sizes must add up to the number of pieces.');
    if (!form.due_date) return setError('Please set a due date.');
    if (!Number.isFinite(down) || down < 0) return setError('The amount paid cannot be negative.');
    if (downExceedsTotal) return setError('The down payment is more than the order total.');
    setBusy(true);
    try {
      const res = await createOrder({ ...form, down_payment: down, customer_id: Number(form.customer_id), created_by: user.user_id, items: payload });
      navigate(`/admin/orders/${res.order_id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="New Order" subtitle="Book a customer order. Prices are computed automatically." actions={<Link className="btn ghost" to="/admin/orders">← Back</Link>} />
      <Alert type="error">{error}</Alert>

      <form onSubmit={save}>
        <div className="card">
          <h3>1. Customer & order details</h3>
          <div className="form-grid">
            <div className="field">
              <label>Customer</label>
              <select className="input" value={form.customer_id} onChange={set('customer_id')}>
                <option value="">Choose a customer…</option>
                {customers.map((c) => <option key={c.customer_id} value={c.customer_id}>{c.name} ({c.customer_type})</option>)}
              </select>
              <span className="muted" style={{ fontSize: 12 }}>Not listed? <Link to="/admin/customers">Add the customer first</Link>.</span>
            </div>
            <div className="field">
              <label>Order channel</label>
              <select className="input" value={form.order_channel} onChange={set('order_channel')}>
                {ORDER_CHANNELS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Payment terms</label>
              <select className="input" value={form.payment_terms} onChange={set('payment_terms')}>
                {PAYMENT_TERMS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            {needsPO && (
              <div className="field">
                <label>PO number</label>
                <input className="input" value={form.po_number} onChange={set('po_number')} placeholder="Purchase order number" />
              </div>
            )}
            <div className="field">
              <label>Due date</label>
              <input className="input" type="date" value={form.due_date} onChange={set('due_date')} />
            </div>
          </div>
          <Alert type="warn">{warning}</Alert>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Notes / specifications</label>
            <textarea className="input" rows={2} value={form.notes} onChange={set('notes')} placeholder="Colors, logo placement, customization method (sublimation, embroidery…)" />
          </div>
        </div>

        <div className="card">
          <h3>2. Products</h3>
          <ItemsEditor products={products} items={items} onChange={setItems} />
        </div>

        <div className="card">
          <h3>3. Down payment (optional)</h3>
          <div className="form-grid">
            <div className="field"><label>Amount paid (₱)</label><input className="input" type="number" min="0" value={form.down_payment} onChange={setDownPayment} /></div>
            <div className="field">
              <label>Method</label>
              <select className="input" value={form.payment_method} onChange={set('payment_method')}>
                {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
          </div>
          {downExceedsTotal && <Alert type="error">The down payment is more than the order total.</Alert>}
          <div className="total-line"><span>Balance after down payment</span><span className="amt">{formatPeso(Math.max(total - down, 0))}</span></div>
        </div>

        <div className="actions" style={{ justifyContent: 'flex-end' }}>
          <Link className="btn ghost" to="/admin/orders">Cancel</Link>
          <button className="btn orange" disabled={busy || downExceedsTotal || down < 0}>{busy ? 'Saving…' : 'Save order'}</button>
        </div>
      </form>
    </>
  );
}
