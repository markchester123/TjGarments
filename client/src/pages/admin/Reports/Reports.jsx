import useFetch from '../../../hooks/useFetch';
import { getSalesReport } from '../../../api/reportApi';
import PageHeader from '../../../components/common/PageHeader';
import StatCard from '../../../components/common/StatCard';
import ProgressBar from '../../../components/common/ProgressBar';
import StatusBadge from '../../../components/common/StatusBadge';
import Loader from '../../../components/common/Loader';
import { formatPeso } from '../../../utils/formatPeso';
import { formatShortDate } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';

// Sales report: sales, collections and outstanding payments. "Print" gives a paper copy.
export default function Reports() {
  const { data: r, loading, error } = useFetch(() => getSalesReport(), []);
  if (loading || error) return <Loader loading={loading} error={error} />;

  return (
    <>
      <PageHeader
        title="Sales Report"
        subtitle="Track sales, collections, and outstanding payments."
        actions={<button className="btn ghost no-print" onClick={() => window.print()}>Print report</button>}
      />

      <div className="grid stats">
        <StatCard label="Total sales" value={formatPeso(r.totalSales)} hint={`${r.orderCount} orders`} tone="navy" />
        <StatCard label="Collected" value={formatPeso(r.collected)} hint={`${r.collectionRate}% of total sales`} tone="green" />
        <StatCard label="Outstanding" value={formatPeso(r.outstanding)} hint="Balance to collect" tone="red" />
        <StatCard label="Pieces ordered" value={r.piecesOrdered} hint="Total quantity" />
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Collection rate</h3>
          <div className="bold" style={{ fontSize: 30, color: 'var(--green)' }}>{r.collectionRate}%</div>
          <ProgressBar value={r.collectionRate} max={100} tone="green" />
          <div className="muted mt" style={{ fontSize: 12 }}>{formatPeso(r.collected)} of {formatPeso(r.totalSales)} collected</div>
        </div>
        <div className="card">
          <h3>Payment status</h3>
          {[['Paid', 'green'], ['Partial', 'orange'], ['Unpaid', 'red']].map(([k, tone]) => (
            <div className="bar-row" key={k}>
              <span>{k}</span>
              <ProgressBar value={r.paymentStatus[k]} max={Math.max(1, r.orderCount)} tone={tone} />
              <strong style={{ textAlign: 'right' }}>{r.paymentStatus[k]}</strong>
            </div>
          ))}
          <div className="muted" style={{ fontSize: 12 }}>{r.orderCount} orders across all payment statuses</div>
        </div>
      </div>

      <div className="card">
        <h3>Sales by product</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th className="num">Pieces</th><th className="num">Sales</th></tr></thead>
            <tbody>
              {r.byProduct.map((p) => (
                <tr key={p.product}><td className="bold">{p.product}</td><td className="num">{p.pieces}</td><td className="num">{formatPeso(p.sales)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Transactions</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Customer</th><th>Due</th><th className="num">Total</th><th className="num">Paid</th><th className="num">Balance</th><th>Payment</th></tr></thead>
            <tbody>
              {r.orders.map((o) => (
                <tr key={o.order_id}>
                  <td className="bold">{orderCode(o.order_id)}</td>
                  <td>{o.customer_name}</td>
                  <td>{formatShortDate(o.due_date)}</td>
                  <td className="num">{formatPeso(o.total_amount)}</td>
                  <td className="num">{formatPeso(o.paid)}</td>
                  <td className={`num ${o.balance > 0 ? 'red-text' : ''}`}>{formatPeso(o.balance)}</td>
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
