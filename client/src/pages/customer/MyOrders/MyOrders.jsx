import { useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getOrders } from '../../../api/orderApi';
import { getNotifications } from '../../../api/productionApi';
import { getDesigns } from '../../../api/designApi';
import DesignPreviewModal from '../../../components/designs/DesignPreviewModal';
import ReferenceDesignModal from '../../../components/designs/ReferenceDesignModal';
import PageHeader from '../../../components/common/PageHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import Loader from '../../../components/common/Loader';
import { formatPeso } from '../../../utils/formatPeso';
import { formatDate } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';

// newest layout version of an order (or undefined when none was uploaded yet)
const latestDesignOf = (designs, orderId) =>
  (designs || []).filter((d) => d.order_id === orderId).sort((a, b) => b.version_no - a.version_no)[0];

// Feature 3: the customer sees the status of their own orders online,
// and a notice appears when an order is ready for pickup.
export default function MyOrders() {
  const { user } = useAuth();
  const { data: orders, loading, error } = useFetch(() => getOrders({ customer_id: user.customer_id }), []);
  const { data: notes } = useFetch(() => getNotifications(user.customer_id), []);
  const { data: designs } = useFetch(() => getDesigns({ customer_id: user.customer_id }), []);
  const [viewing, setViewing] = useState(null);
  const [viewingReference, setViewingReference] = useState(null);
  if (loading || error) return <Loader loading={loading} error={error} />;

  const ready = orders.filter((o) => o.status === 'Completed');

  return (
    <>
      <PageHeader title="My Orders" subtitle="Follow the progress of your orders." actions={<Link className="btn orange" to="/portal/place-order">+ New order</Link>} />

      {ready.map((o) => (
        <div className="notice-ready" key={o.order_id}>
          🎉 Your order {orderCode(o.order_id)} is ready for pickup!
          {o.balance > 0 && <> Remaining balance: {formatPeso(o.balance)}.</>}
        </div>
      ))}
      {(notes || []).length > 0 && ready.length === 0 && (
        <div className="notice-ready">{notes[0].message}</div>
      )}

      {orders.length === 0 && <div className="card empty">You have no orders yet. <Link to="/portal">Browse the catalog</Link> to get started.</div>}

      {orders.map((o) => (
        <div className="card" key={o.order_id}>
          <div className="row-between">
            <div>
              <strong style={{ fontSize: 16 }}>{orderCode(o.order_id)}</strong> <span className="muted">· {o.item_summary}</span>
              <div className="muted" style={{ fontSize: 12 }}>{o.total_qty} pcs · ordered {formatDate(o.order_date)} · needed by {formatDate(o.due_date)}</div>
            </div>
            <div className="actions">
              {latestDesignOf(designs, o.order_id) && (
                <button className="btn small ghost" onClick={() => setViewing(latestDesignOf(designs, o.order_id))}>View design</button>
              )}
              {o.reference_url && (
                <button className="btn small ghost" onClick={() => setViewingReference(o)}>View reference</button>
              )}
              <StatusBadge status={o.status} />
            </div>
          </div>

          <div className="row-between mt" style={{ fontSize: 13 }}>
            <span>Total <strong>{formatPeso(o.total_amount)}</strong> · Paid <strong>{formatPeso(o.paid)}</strong></span>
            <span>Balance <strong className={o.balance > 0 ? 'red-text' : 'green-text'}>{formatPeso(o.balance)}</strong></span>
          </div>
        </div>
      ))}

      {viewing && <DesignPreviewModal design={viewing} onClose={() => setViewing(null)} />}
      {viewingReference && <ReferenceDesignModal order={viewingReference} onClose={() => setViewingReference(null)} />}
    </>
  );
}
