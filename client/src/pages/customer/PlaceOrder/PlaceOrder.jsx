import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getProducts } from '../../../api/productApi';
import { createOrder } from '../../../api/orderApi';
import PageHeader from '../../../components/common/PageHeader';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import ItemsEditor from '../../../components/orders/ItemsEditor';
import { LEAD_TIME_DAYS } from '../../../utils/constants';
import { daysFromNow, leadTimeWarning } from '../../../utils/dateHelpers';
import { newItem, itemsToPayload, sizesTotal } from '../../../utils/orderItems';
import { orderCode } from '../../../utils/orderCode';

// Online ordering: the customer submits the order and the product specifications.
// Staff will review it and generate the Job Order.
export default function PlaceOrder() {
  const { user } = useAuth();
  const location = useLocation();
  const { data: products, loading, error } = useFetch(() => getProducts(), []);

  const [items, setItems] = useState(() => [newItem(location.state?.product_id)]);
  const [dueDate, setDueDate] = useState(daysFromNow(LEAD_TIME_DAYS));
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  if (loading || error) return <Loader loading={loading} error={error} />;

  const warning = leadTimeWarning(dueDate);

  const pickFile = (e) => {
    const f = e.target.files?.[0] || null;
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(f && f.type.startsWith('image/') ? URL.createObjectURL(f) : '');
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const payload = itemsToPayload(items);
    if (payload.length === 0) return setFormError('Choose at least one product and enter how many pieces you need.');
    if (items.some((i) => sizesTotal(i) > 0 && sizesTotal(i) !== Number(i.quantity))) return setFormError('The sizes must add up to the number of pieces.');
    setBusy(true);
    try {
      const res = await createOrder({
        customer_id: user.customer_id,
        created_by: user.user_id,
        order_channel: 'Online',
        payment_terms: 'Cash',
        due_date: dueDate,
        notes,
        reference_file: file,
        items: payload,
      });
      setDone(res.order_id);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 36 }}>
        <h2>Order submitted ✅</h2>
        <p>Your order number is <strong>{orderCode(done)}</strong>. Our staff will review it and contact you if anything is missing.</p>
        <div className="actions" style={{ justifyContent: 'center' }}>
          <Link className="btn orange" to="/portal/my-orders">Track my orders</Link>
          <button className="btn ghost" onClick={() => { setDone(null); setItems([newItem()]); setNotes(''); setFile(null); setPreview(''); }}>Place another order</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Place an Order" subtitle="Tell us what you need. We review every order before production starts." />
      <Alert type="error">{formError}</Alert>
      <form onSubmit={submit}>
        <div className="card">
          <h3>1. What do you need?</h3>
          <ItemsEditor products={products} items={items} onChange={setItems} />
        </div>

        <div className="card">
          <h3>2. Details</h3>
          <div className="form-grid">
            <div className="field">
              <label>Date you need it</label>
              <input className="input" type="date" min={daysFromNow(0)} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div className="field">
              <label>Reference design (optional)</label>
              <input className="input" type="file" accept="image/*,.pdf" onChange={pickFile} />
              <span className="muted" style={{ fontSize: 12 }}>A picture (PNG/JPG) is printed on your Job Order.</span>
              {preview && <img className="ref-thumb" src={preview} alt="Selected reference design" />}
            </div>
          </div>
          <Alert type="warn">{warning}</Alert>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Product specifications / notes</label>
            <textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Colors, logo or name placement, printing or embroidery, etc." />
          </div>
        </div>

        <div className="actions" style={{ justifyContent: 'flex-end' }}>
          <button className="btn orange" disabled={busy}>{busy ? 'Submitting…' : 'Submit order'}</button>
        </div>
      </form>
    </>
  );
}
