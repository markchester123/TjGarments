import { Link, useNavigate } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import { getDashboard } from '../../../api/reportApi';
import PageHeader from '../../../components/common/PageHeader';
import StatCard from '../../../components/common/StatCard';
import StatusBadge from '../../../components/common/StatusBadge';
import ProgressBar from '../../../components/common/ProgressBar';
import Loader from '../../../components/common/Loader';
import { formatPeso } from '../../../utils/formatPeso';
import { formatShortDate, dueState, daysUntil } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';
import { DEPARTMENTS } from '../../../utils/constants';
import { NOT_STARTED, deptLabel } from '../../../utils/production';

export default function Dashboard() {
  const { data, loading, error } = useFetch(() => getDashboard(), []);
  const navigate = useNavigate();
  if (loading || error) return <Loader loading={loading} error={error} />;

  const maxStage = Math.max(1, ...Object.values(data.deptPieces));

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Overview of orders, production, payments and stock." />

      <div className="grid stats">
        <StatCard label="Total Orders" value={data.totalActive} hint="All active orders" tone="navy" />
        <StatCard label="In Production" value={data.inProduction} hint="Cutting → Finishing" />
        <StatCard label="Collected" value={formatPeso(data.collected)} hint="Payments received" tone="green" />
        <StatCard label="Outstanding" value={formatPeso(data.outstanding)} hint="Balance to collect" tone="red" />
      </div>

      {/* Feature 2 & 5: alerts */}
      {(data.overdue.length > 0 || data.dueSoon.length > 0 || data.lowStock.length > 0) && (
        <div className="grid two">
          {(data.overdue.length > 0 || data.dueSoon.length > 0) && (
            <div className="card">
              <h3> Deadline alerts</h3>
              {data.overdue.map((o) => (
                <div key={o.order_id} className="summary-line">
                  <span><Link to={`/admin/orders/${o.order_id}`} className="bold">{orderCode(o.order_id)}</Link> · {o.customer_name}</span>
                  <span className="red-text">Overdue by {Math.abs(daysUntil(o.due_date))} day(s)</span>
                </div>
              ))}
              {data.dueSoon.map((o) => (
                <div key={o.order_id} className="summary-line">
                  <span><Link to={`/admin/orders/${o.order_id}`} className="bold">{orderCode(o.order_id)}</Link> · {o.customer_name}</span>
                  <span style={{ color: 'var(--amber)', fontWeight: 700 }}>
                    {daysUntil(o.due_date) === 0 ? 'Due today' : `Due in ${daysUntil(o.due_date)} day(s)`}
                  </span>
                </div>
              ))}
            </div>
          )}
          {data.lowStock.length > 0 && (
            <div className="card">
              <h3> Low-stock alerts</h3>
              {data.lowStock.map((m) => (
                <div key={m.material_id} className="summary-line">
                  <span className="bold">{m.material_name}</span>
                  <span className="red-text">{m.qty_on_hand} {m.unit} left (reorder at {m.reorder_level})</span>
                </div>
              ))}
              <div className="muted mt" style={{ fontSize: 12 }}>Please buy more of these materials.</div>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <h3>Production Status (pieces per department)</h3>
        {[NOT_STARTED, ...DEPARTMENTS].map((s) => (
          <div className="bar-row" key={s}>
            <span>{deptLabel(s)}</span>
            <ProgressBar value={data.deptPieces[s]} max={maxStage} tone={s === 'Ready' ? 'green' : ''} />
            <strong style={{ textAlign: 'right' }}>{data.deptPieces[s]}</strong>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Recent Orders</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Order</th><th>Customer</th><th>Item</th><th className="num">Qty</th><th>Due</th><th>Status</th><th>Payment</th></tr>
            </thead>
            <tbody>
              {data.recentOrders.map((o) => (
                <tr key={o.order_id} className={`clickable ${dueState(o)}`} onClick={() => navigate(`/admin/orders/${o.order_id}`)}>
                  <td className="bold">{orderCode(o.order_id)}</td>
                  <td>{o.customer_name}</td>
                  <td>{o.item_summary}</td>
                  <td className="num">{o.total_qty}</td>
                  <td>{formatShortDate(o.due_date)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td><StatusBadge status={o.payment_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
