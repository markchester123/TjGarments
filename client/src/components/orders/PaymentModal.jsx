import { useState } from 'react';
import Modal from '../common/Modal';
import Alert from '../common/Alert';
import { recordPayment } from '../../api/paymentApi';
import useAuth from '../../hooks/useAuth';
import { PAYMENT_METHODS } from '../../utils/constants';
import { formatPeso } from '../../utils/formatPeso';
import { orderCode } from '../../utils/orderCode';
import { todayISO } from '../../utils/dateHelpers';

// Record a payment for an order. Used by the Payments page and the Order details page.
// props: orders (list that still have a balance), defaultOrderId, onClose, onSaved
export default function PaymentModal({ orders, defaultOrderId = '', onClose, onSaved }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    order_id: String(defaultOrderId || ''),
    amount: '',
    method: 'Cash',
    reference_no: '',
    payment_date: todayISO(),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const order = orders.find((o) => String(o.order_id) === String(form.order_id));

  const save = async () => {
    setError('');
    setBusy(true);
    try {
      await recordPayment({ ...form, order_id: Number(form.order_id), recorded_by: user.user_id });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Record payment"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn green" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save payment'}</button>
        </>
      }
    >
      <Alert type="error">{error}</Alert>
      <div className="field">
        <label>Order</label>
        <select className="input" value={form.order_id} onChange={set('order_id')}>
          <option value="">Choose an order…</option>
          {orders.map((o) => (
            <option key={o.order_id} value={o.order_id}>
              {orderCode(o.order_id)} · {o.customer_name} · balance {formatPeso(o.balance)}
            </option>
          ))}
        </select>
      </div>
      {order && (
        <div className="alert info">
          Total {formatPeso(order.total_amount)} · Paid {formatPeso(order.paid)} · <strong>Balance {formatPeso(order.balance)}</strong>
        </div>
      )}
      <div className="form-grid">
        <div className="field"><label>Amount (₱)</label><input className="input" type="number" min="1" value={form.amount} onChange={set('amount')} /></div>
        <div className="field"><label>Date received</label><input className="input" type="date" value={form.payment_date} onChange={set('payment_date')} /></div>
        <div className="field">
          <label>Method</label>
          <select className="input" value={form.method} onChange={set('method')}>
            {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div className="field"><label>Reference / receipt no.</label><input className="input" value={form.reference_no} onChange={set('reference_no')} /></div>
      </div>
      <div className="muted" style={{ fontSize: 12 }}>
        Payments are only recorded here. The system does not process online payments (GCash, bank, card).
      </div>
    </Modal>
  );
}
