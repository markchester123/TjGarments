import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getOrders } from '../../../api/orderApi';
import PageHeader from '../../../components/common/PageHeader';
import SearchBar from '../../../components/common/SearchBar';
import StatusBadge from '../../../components/common/StatusBadge';
import Loader from '../../../components/common/Loader';
import { formatPeso } from '../../../utils/formatPeso';
import { formatShortDate, dueState } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';
import { ORDER_STATUSES } from '../../../utils/constants';

export default function OrderList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: orders, loading, error } = useFetch(() => getOrders(), []);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');

  const canEdit = user.role === 'admin' || user.role === 'staff';
  const isProduction = user.role === 'production';

  const filtered = useMemo(() => {
    if (!orders) return [];
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (status !== 'All' && o.status !== status) return false;
      if (!q) return true;
      return (
        orderCode(o.order_id).toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.item_summary.toLowerCase().includes(q)
      );
    });
  }, [orders, search, status]);

  if (loading || error) return <Loader loading={loading} error={error} />;

  const count = (s) => orders.filter((o) => o.status === s).length;

  return (
    <>
      <PageHeader
        title={isProduction ? 'Job Orders' : 'Orders'}
        subtitle={isProduction ? 'View the job orders and product specifications.' : 'Search, review and manage customer orders.'}
        actions={canEdit && <Link className="btn orange" to="/admin/orders/new">+ New order</Link>}
      />

      <SearchBar value={search} onChange={setSearch} placeholder="Search by order ID, customer or item…" />

      <div className="pills">
        <button className={`pill ${status === 'All' ? 'on' : ''}`} onClick={() => setStatus('All')}>All ({orders.length})</button>
        {ORDER_STATUSES.map((s) => (
          <button key={s} className={`pill ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>{s} ({count(s)})</button>
        ))}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th><th>Customer</th><th>Item</th><th className="num">Qty</th><th>Due</th><th>Status</th>
                {!isProduction && <><th>Payment</th><th className="num">Balance</th></>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr><td colSpan={8} className="empty">No orders found.</td></tr>}
              {filtered.map((o) => (
                <tr key={o.order_id} className={`clickable ${dueState(o)}`} onClick={() => navigate(`/admin/orders/${o.order_id}`)}>
                  <td className="bold">{orderCode(o.order_id)}</td>
                  <td>{o.customer_name}</td>
                  <td>{o.item_summary}</td>
                  <td className="num">{o.total_qty}</td>
                  <td>
                    {formatShortDate(o.due_date)}
                    {dueState(o) === 'overdue' && <> <StatusBadge status="Overdue" /></>}
                    {dueState(o) === 'soon' && <> <StatusBadge status="Soon" /></>}
                  </td>
                  <td><StatusBadge status={o.status} /></td>
                  {!isProduction && (
                    <>
                      <td><StatusBadge status={o.payment_status} /></td>
                      <td className={`num ${o.balance > 0 ? 'red-text' : 'green-text'}`}>{formatPeso(o.balance)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
