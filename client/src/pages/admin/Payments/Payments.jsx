import { useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import { getPayments } from '../../../api/paymentApi';
import { getOrders } from '../../../api/orderApi';
import PageHeader from '../../../components/common/PageHeader';
import StatCard from '../../../components/common/StatCard';
import StatusBadge from '../../../components/common/StatusBadge';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import PaymentModal from '../../../components/orders/PaymentModal';
import { formatPeso } from '../../../utils/formatPeso';
import { formatDate } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';

export default function Payments() {
  const { data: payments, loading: l1, error: e1, reload: r1 } = useFetch(() => getPayments(), []);
  const { data: orders, loading: l2, error: e2, reload: r2 } = useFetch(() => getOrders(), []);
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState('');

  if (l1 || l2 || e1 || e2) return <Loader loading={l1 || l2} error={e1 || e2} />;

  const live = orders.filter((o) => o.status !== 'Cancelled');
  const owing = live.filter((o) => o.balance > 0);
  const collected = live.reduce((s, o) => s + o.paid, 0);
  const outstanding = live.reduce((s, o) => s + o.balance, 0);

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="Record customer payments and monitor outstanding balances."
        actions={<button className="btn orange" onClick={() => setShow(true)}>+ Record payment</button>}
      />

      <div className="grid stats">
        <StatCard label="Collected" value={formatPeso(collected)} hint="Payments received" tone="green" />
        <StatCard label="Outstanding" value={formatPeso(outstanding)} hint="Balance to collect" tone="red" />
        <StatCard label="Orders with balance" value={owing.length} hint="Not fully paid" tone="orange" />
      </div>
      <Alert type="success">{msg}</Alert>

      <div className="card">
        <h3>Orders with a balance</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Customer</th><th className="num">Total</th><th className="num">Paid</th><th className="num">Balance</th><th>Payment</th></tr></thead>
            <tbody>
              {owing.length === 0 && <tr><td colSpan={6} className="empty">Everything is fully paid. 🎉</td></tr>}
              {owing.map((o) => (
                <tr key={o.order_id}>
                  <td><Link to={`/admin/orders/${o.order_id}`} className="bold">{orderCode(o.order_id)}</Link></td>
                  <td>{o.customer_name}</td>
                  <td className="num">{formatPeso(o.total_amount)}</td>
                  <td className="num">{formatPeso(o.paid)}</td>
                  <td className="num red-text">{formatPeso(o.balance)}</td>
                  <td><StatusBadge status={o.payment_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Payment history</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Order</th><th>Customer</th><th>Method</th><th>Reference</th><th>Recorded by</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.payment_id}>
                  <td>{formatDate(p.payment_date)}</td>
                  <td className="bold">{orderCode(p.order_id)}</td>
                  <td>{p.customer_name}</td>
                  <td>{p.method}</td>
                  <td>{p.reference_no || '—'}</td>
                  <td>{p.recorded_by_name}</td>
                  <td className="num bold">{formatPeso(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <PaymentModal
          orders={owing.filter((o) => !['Released'].includes(o.status) || o.balance > 0)}
          onClose={() => setShow(false)}
          onSaved={() => { setShow(false); setMsg('Payment recorded.'); r1(); r2(); }}
        />
      )}
    </>
  );
}
