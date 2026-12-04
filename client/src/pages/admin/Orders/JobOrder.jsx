import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getOrder } from '../../../api/orderApi';
import Loader from '../../../components/common/Loader';
import { formatDate } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';

// Printable Job Order (JO). It is generated automatically from the order data,
// so nobody has to encode the same details twice.
export default function JobOrder() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: o, loading, error } = useFetch(() => getOrder(id), [id]);
  const [preparedBy, setPreparedBy] = useState('');
  const [layoutProduction, setLayoutProduction] = useState('');
  const [qualityControl, setQualityControl] = useState('');
  if (loading || error) return <Loader loading={loading} error={error} />;

  const latest = [...o.designs].sort((a, b) => b.version_no - a.version_no)[0];
  const refImage = o.reference_url && /^image\//.test(o.reference_type || '');
  const layoutImage = latest?.file_url && (latest.file_type || '').startsWith('image/');

  return (
    <>
      <div className="actions no-print" style={{ marginBottom: 14 }}>
        <Link className="btn ghost" to={`/admin/orders/${o.order_id}`}>← Back to order</Link>
        <button className="btn orange" onClick={() => window.print()}>Print Job Order</button>
      </div>

      <div className="jo">
        <h2>TJ GARMENTS</h2>
        <div style={{ textAlign: 'center', fontSize: 12 }} className="muted">Purok Almasiga, Sison Subdivision, Magugpo South, Tagum City, Davao del Norte</div>
        <h3 style={{ textAlign: 'center', margin: '12px 0' }}>JOB ORDER — {orderCode(o.order_id)}</h3>

        {layoutImage && (
          <div className="jo-layout-top">
            <div className="jo-layout-heading"><b>Layout / design:</b> v{latest.version_no} ({latest.approval_status})</div>
            <figure>
              <img src={latest.file_url} alt="Approved layout" />
            </figure>
          </div>
        )}

        <div className="row">
          <div><b>Customer:</b> {o.customer_name}</div>
          <div><b>Order date:</b> {formatDate(o.order_date)}</div>
          <div><b>Contact no.:</b> {o.customer?.contact_no || '—'}</div>
          <div><b>Due date:</b> <strong>{formatDate(o.due_date)}</strong></div>
          <div><b>Order channel:</b> {o.order_channel}</div>
          <div><b>PO number:</b> {o.po_number || '—'}</div>
        </div>

        <table>
          <thead><tr><th>Product</th><th>Sizes</th><th className="num">Qty</th></tr></thead>
          <tbody>
            {o.items.map((it) => (
              <tr key={it.item_id}>
                <td className="bold">{it.product_name}</td>
                <td>{it.sizes?.length ? it.sizes.map((s) => `${s.size_label}: ${s.quantity}`).join(', ') : '—'}</td>
                <td className="num">{it.quantity}</td>
              </tr>
            ))}
            <tr><td colSpan={2} className="bold num">Total pieces</td><td className="num bold">{o.total_qty}</td></tr>
          </tbody>
        </table>

        <div className="row">
          <div style={{ gridColumn: '1 / -1' }}><b>Notes / specs:</b> {o.notes || '—'}</div>
          {!layoutImage && <div><b>Layout / design:</b> {latest ? `v${latest.version_no} (${latest.approval_status})` : 'Not yet uploaded'}</div>}
        </div>

        {/* Pictures that are not the layout remain in the lower details area. */}
        {refImage ? (
          <div className="jo-images">
            <figure>
              <img src={o.reference_url} alt="Customer reference design" />
              <figcaption>Customer reference design</figcaption>
            </figure>
          </div>
        ) : (
          o.reference_file && <div className="muted" style={{ fontSize: 12 }}>Reference file: {o.reference_file}</div>
        )}

        <div className="sign">
          <div>
            <input className="jo-sign-input" value={preparedBy} onChange={(e) => setPreparedBy(e.target.value)} aria-label="Prepared by" />
            <div className="jo-sign-label">Prepared by</div>
          </div>
          <div>
            <input className="jo-sign-input" value={layoutProduction} onChange={(e) => setLayoutProduction(e.target.value)} aria-label="Layout / Production" />
            <div className="jo-sign-label">Layout / Production</div>
          </div>
          <div>
            <input className="jo-sign-input" value={qualityControl} onChange={(e) => setQualityControl(e.target.value)} aria-label="Quality Control" />
            <div className="jo-sign-label">Quality Control</div>
          </div>
        </div>
        <div className="muted" style={{ fontSize: 11, marginTop: 16 }}>Printed by {user.firstname} {user.lastname}</div>
      </div>
    </>
  );
}
