import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getProductionOrders } from '../../../api/productionApi';
import PageHeader from '../../../components/common/PageHeader';
import StatCard from '../../../components/common/StatCard';
import SearchBar from '../../../components/common/SearchBar';
import Loader from '../../../components/common/Loader';
import { DEPARTMENTS } from '../../../utils/constants';
import { deptLabel } from '../../../utils/production';
import { formatShortDate, dueState } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';

// Production orders: pieces per department for every active order.
// Production staff press "View / update" to record a transfer; the admin can only view.
export default function Production() {
  const { user } = useAuth();
  const canUpdate = user.role === 'production';
  const { data: orders, loading, error } = useFetch(() => getProductionOrders(), []);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!orders) return [];
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) =>
      orderCode(o.order_id).toLowerCase().includes(q) ||
      o.customer_name.toLowerCase().includes(q) ||
      o.item_summary.toLowerCase().includes(q)
    );
  }, [orders, search]);

  if (loading || error) return <Loader loading={loading} error={error} />;

  const inProduction = orders.reduce((n, o) => n + o.in_production_qty, 0);
  const ready = orders.reduce((n, o) => n + o.dept.Ready, 0);

  return (
    <>
      <PageHeader
        title="Production orders"
        subtitle={canUpdate ? 'View workloads and record completed pieces by department.' : 'View workloads by department. Only production staff can update the counts.'}
      />

      <div className="grid stats">
        <StatCard label="Active orders" value={orders.length} tone="navy" />
        <StatCard label="Pieces in production" value={`${inProduction} pcs`} tone="navy" />
        <StatCard label="Ready for release" value={`${ready} pcs`} tone="green" />
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Search order ID, customer, or item…" />

      <div className="card">
        <h3>Orders in production ({filtered.length})</h3>
        <div className="table-wrap">
          <table className="prod-table">
            <thead>
              <tr>
                <th>Order / Customer</th><th>Item</th><th>Qty</th>
                {DEPARTMENTS.map((d) => <th key={d}>{d === 'Ready' ? 'Ready' : d}</th>)}
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr><td colSpan={9} className="empty">No orders found.</td></tr>}
              {filtered.map((o) => (
                <tr key={o.order_id} className={dueState(o)}>
                  <td>
                    <Link className="prod-code" to={`/admin/production/${o.order_id}`}>{orderCode(o.order_id)}</Link>
                    <div className="prod-sub">{o.customer_name}</div>
                  </td>
                  <td>
                    <div className="bold">{o.item_summary}</div>
                    <div className={`prod-sub ${dueState(o) === 'overdue' ? 'red-text' : ''}`}>Due {formatShortDate(o.due_date)}</div>
                  </td>
                  <td className="bold">{o.total_qty}</td>
                  {DEPARTMENTS.map((d) => (
                    <td key={d} className={d === 'Ready' && o.dept[d] > 0 ? 'green-text' : ''} title={deptLabel(d)}>{o.dept[d]}</td>
                  ))}
                  <td className="num">
                    <Link className="btn small tint" to={`/admin/production/${o.order_id}`}>{canUpdate ? 'View / update' : 'View'}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="prod-sub" style={{ marginTop: 12 }}>Counts show the pieces currently in each department.</div>
      </div>
    </>
  );
}
