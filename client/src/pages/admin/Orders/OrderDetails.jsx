import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getOrder, cancelOrder, releaseOrder } from '../../../api/orderApi';
import PageHeader from '../../../components/common/PageHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import StageTracker from '../../../components/orders/StageTracker';
import PaymentModal from '../../../components/orders/PaymentModal';
import DesignPreviewModal from '../../../components/designs/DesignPreviewModal';
import ReferenceDesignModal from '../../../components/designs/ReferenceDesignModal';
import { formatPeso } from '../../../utils/formatPeso';
import { formatDate, dueState, daysUntil } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';

export default function OrderDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: o, loading, error, reload } = useFetch(() => getOrder(id), [id]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [showPay, setShowPay] = useState(false);
  const [viewingLayout, setViewingLayout] = useState(null);
  const [showReference, setShowReference] = useState(false);

  const canEdit = user.role === 'admin' || user.role === 'staff';
  const isProduction = user.role === 'production';

  if (loading || error) return <Loader loading={loading} error={error} />;

  const closed = ['Cancelled', 'Released'].includes(o.status);
  const state = dueState(o);
  const isReady = o.status === 'Completed';
  const fullyPaid = Number(o.total_amount) > 0 && Number(o.balance) <= 0;
  const notStarted = o.status === 'Pending';
  const paymentLabel = Number(o.paid) > 0 ? 'only partially paid' : 'unpaid';
  const showRelease = isReady && fullyPaid;
  const unpaidWarning = isReady && !fullyPaid;
  const showCancel = !closed && notStarted;

  const act = async (fn, okText) => {
    setMsg({ type: '', text: '' });
    try {
      await fn(o.order_id);
      setMsg({ type: 'success', text: okText });
      reload();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const latestDesign = [...o.designs].sort((a, b) => b.version_no - a.version_no)[0];

  return (
    <>
      <PageHeader
        title={orderCode(o.order_id)}
        subtitle={`${o.customer_name} · ordered ${formatDate(o.order_date)}`}
        actions={
          <>
            <Link className="btn ghost" to="/admin/orders">← Back</Link>
            <Link className="btn" to={`/admin/orders/${o.order_id}/job-order`}>Job Order</Link>
            {canEdit && showRelease && (
              <button className="btn green" onClick={() => act(releaseOrder, 'Order released to the customer.')}>Release to customer</button>
            )}
            {canEdit && showCancel && (
              <button className="btn red" onClick={() => window.confirm('Cancel this order?') && act(cancelOrder, 'Order cancelled.')}>Cancel order</button>
            )}
            <button className="btn ghost" onClick={() => setShowReference(true)}>Reference design</button>
          </>
        }
      />

      <Alert type={msg.type || 'info'}>{msg.text}</Alert>
      {canEdit && !closed && unpaidWarning && (
        <Alert type="warn">
          This order is finished but cannot be released yet — it is {paymentLabel}.
          Remaining balance: <strong>{formatPeso(o.balance)}</strong>. Record the full payment to enable release.
        </Alert>
      )}
      {state === 'overdue' && <Alert type="error">This order is overdue by {Math.abs(daysUntil(o.due_date))} day(s).</Alert>}
      {state === 'soon' && <Alert type="warn">This order is due {daysUntil(o.due_date) === 0 ? 'today' : `in ${daysUntil(o.due_date)} day(s)`}.</Alert>}

      <div className="grid two">
        <div className="card">
          <h3>Order information</h3>
          <div className="summary-line"><span className="muted">Status</span><StatusBadge status={o.status} /></div>
          <div className="summary-line"><span className="muted">Customer</span><strong>{o.customer_name}</strong></div>
          <div className="summary-line"><span className="muted">Contact</span><span>{o.customer?.contact_no || '—'}</span></div>
          <div className="summary-line"><span className="muted">Channel</span><span>{o.order_channel}</span></div>
          <div className="summary-line"><span className="muted">Due date</span><strong>{formatDate(o.due_date)}</strong></div>
          {!isProduction && <div className="summary-line"><span className="muted">Payment terms</span><span>{o.payment_terms}</span></div>}
          {o.po_number && <div className="summary-line"><span className="muted">PO number</span><span>{o.po_number}</span></div>}
          {o.notes && <div className="mt"><span className="muted">Notes: </span>{o.notes}</div>}
          <div className="summary-line mt"><span className="muted">Reference design</span>{o.reference_url ? <button className="btn small ghost" onClick={() => setShowReference(true)}>View reference</button> : <span className="muted">Not attached</span>}</div>
        </div>

        <div className="card">
          <h3>Production progress</h3>
          <StageTracker stage={o.stage} />
          <div className="mt">
            <div className="summary-line">
              <span className="muted">Latest design</span>
              {latestDesign ? (
                <span>v{latestDesign.version_no} <StatusBadge status={latestDesign.approval_status} /></span>
              ) : (
                <span className="muted">No layout uploaded yet</span>
              )}
            </div>
            {latestDesign?.approved_date && (
              <div className="summary-line"><span className="muted">Approved on</span><span>{formatDate(latestDesign.approved_date)}</span></div>
            )}
          </div>
          {user.role !== 'staff' && <Link className="btn small ghost mt" to="/admin/production">Open production board</Link>}
          {latestDesign && (
            <button className="btn small ghost mt" onClick={() => setViewingLayout(latestDesign)}>View layout</button>
          )}
        </div>
      </div>

      <div className="card">
        <h3>Items</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Product</th><th>Sizes</th><th className="num">Qty</th>{!isProduction && <><th className="num">Unit price</th><th className="num">Subtotal</th></>}</tr>
            </thead>
            <tbody>
              {o.items.map((it) => (
                <tr key={it.item_id}>
                  <td className="bold">{it.product_name}</td>
                  <td>{it.sizes?.length ? it.sizes.map((s) => `${s.size_label}: ${s.quantity}`).join(' · ') : <span className="muted">—</span>}</td>
                  <td className="num">{it.quantity}</td>
                  {!isProduction && <><td className="num">{formatPeso(it.unit_price)}</td><td className="num">{formatPeso(it.subtotal)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {!isProduction && (
        <div className="card">
          <div className="row-between" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Payments</h3>
            {canEdit && !closed && o.balance > 0 && <button className="btn small orange" onClick={() => setShowPay(true)}>+ Record payment</button>}
          </div>
          <div className="grid stats" style={{ marginBottom: 8 }}>
            <div className="stat"><div className="label">Total</div><div className="value" style={{ fontSize: 22 }}>{formatPeso(o.total_amount)}</div></div>
            <div className="stat green"><div className="label">Paid</div><div className="value" style={{ fontSize: 22 }}>{formatPeso(o.paid)}</div></div>
            <div className="stat red"><div className="label">Balance</div><div className="value" style={{ fontSize: 22 }}>{formatPeso(o.balance)}</div></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th className="num">Amount</th></tr></thead>
              <tbody>
                {o.payments.length === 0 && <tr><td colSpan={4} className="empty">No payments yet.</td></tr>}
                {o.payments.map((p) => (
                  <tr key={p.payment_id}>
                    <td>{formatDate(p.payment_date)}</td><td>{p.method}</td><td>{p.reference_no || '—'}</td>
                    <td className="num bold">{formatPeso(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showPay && (
        <PaymentModal
          orders={[o]}
          defaultOrderId={o.order_id}
          onClose={() => setShowPay(false)}
          onSaved={() => { setShowPay(false); setMsg({ type: 'success', text: 'Payment recorded.' }); reload(); }}
        />
      )}

      {viewingLayout && (
        <DesignPreviewModal
          design={viewingLayout}
          onClose={() => setViewingLayout(null)}
        />
      )}

      {showReference && (
        <ReferenceDesignModal
          order={o}
          onClose={() => setShowReference(false)}
        />
      )}
    </>
  );
}
