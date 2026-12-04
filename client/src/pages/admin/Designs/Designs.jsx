import { useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getDesigns, uploadDesign } from '../../../api/designApi';
import { getActiveOrders } from '../../../api/productionApi';
import PageHeader from '../../../components/common/PageHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import Modal from '../../../components/common/Modal';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import { formatDate } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';

// Feature 4: the layout artist uploads the layout, the customer approves it (or asks for changes),
// and printing cannot start until it is approved. The approval date is saved.
export default function Designs() {
  const { user } = useAuth();
  const { data: designs, loading, error, reload } = useFetch(() => getDesigns(), []);
  const { data: orders } = useFetch(() => getActiveOrders(), []);
  const [show, setShow] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [file, setFile] = useState(null);
  const [modalError, setModalError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading || error) return <Loader loading={loading} error={error} />;

  const upload = async () => {
    setModalError('');
    if (!orderId) return setModalError('Choose the order this layout is for.');
    if (!file) return setModalError('Choose a layout file to upload.');
    const allowed = /\.(png|jpe?g|gif|webp|pdf)$/i.test(file.name);
    if (!allowed) return setModalError('Choose an image (PNG, JPG, GIF, or WebP) or PDF file.');
    if (file.size > 15 * 1024 * 1024) return setModalError('That file is too large. Choose a file smaller than 15 MB.');
    setBusy(true);
    try {
      await uploadDesign({ order_id: Number(orderId), file, uploaded_by: user.user_id });
      setShow(false); setOrderId(''); setFile(null);
      setMsg('Layout uploaded. It is now waiting for the customer’s approval.');
      reload();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Designs"
        subtitle="Layouts and their approval status."
        actions={<button className="btn orange" onClick={() => { setShow(true); setModalError(''); }}>+ Upload layout</button>}
      />
      <Alert type="success">{msg}</Alert>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Customer</th><th>File</th><th>Version</th><th>Uploaded by</th><th>Status</th><th>Approved on</th></tr></thead>
            <tbody>
              {designs.length === 0 && <tr><td colSpan={7} className="empty">No layouts uploaded yet.</td></tr>}
              {designs.map((d) => (
                <tr key={d.design_id}>
                  <td><Link to={`/admin/orders/${d.order_id}`} className="bold">{orderCode(d.order_id)}</Link></td>
                  <td>{d.customer_name}</td>
                  <td>{d.file_name}</td>
                  <td>v{d.version_no}</td>
                  <td>{d.uploaded_by_name}</td>
                  <td><StatusBadge status={d.approval_status} /></td>
                  <td>{formatDate(d.approved_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <Modal
          title="Upload layout"
          onClose={() => setShow(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setShow(false)}>Cancel</button>
              <button className="btn green" onClick={upload} disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button>
            </>
          }
        >
          <Alert type="error">{modalError}</Alert>
          <div className="field">
            <label>Order</label>
            <select className="input" value={orderId} onChange={(e) => setOrderId(e.target.value)}>
              <option value="">Choose an order…</option>
              {(orders || []).map((o) => <option key={o.order_id} value={o.order_id}>{orderCode(o.order_id)} · {o.customer_name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Layout file (image or PDF)</label>
            <input className="input" type="file" accept="image/*,.pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </div>
          <div className="muted" style={{ fontSize: 12 }}>A new upload for the same order becomes the next version and must be approved again.</div>
        </Modal>
      )}
    </>
  );
}
