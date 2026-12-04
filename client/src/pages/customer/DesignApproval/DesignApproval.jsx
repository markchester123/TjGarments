import { useState } from 'react';
import useFetch from '../../../hooks/useFetch';
import useAuth from '../../../hooks/useAuth';
import { getDesigns, reviewDesign } from '../../../api/designApi';
import PageHeader from '../../../components/common/PageHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import Alert from '../../../components/common/Alert';
import Loader from '../../../components/common/Loader';
import DesignPreviewModal from '../../../components/designs/DesignPreviewModal';
import { formatDate } from '../../../utils/dateHelpers';
import { orderCode } from '../../../utils/orderCode';

// Feature 4: the customer approves the layout or asks for changes.
// Printing cannot start until the design is approved.
export default function DesignApproval() {
  const { user } = useAuth();
  const { data: designs, loading, error, reload } = useFetch(() => getDesigns({ customer_id: user.customer_id }), []);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [viewing, setViewing] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);

  if (loading || error) return <Loader loading={loading} error={error} />;

  const pending = designs.filter((d) => d.approval_status === 'Pending');
  const history = designs.filter((d) => d.approval_status !== 'Pending');

  const review = async (d, status) => {
    if (reviewingId) return;
    setReviewingId(d.design_id);
    setMsg({ type: '', text: '' });
    try {
      await reviewDesign(d.design_id, status);
      setMsg({
        type: 'success',
        text: status === 'Approved' ? `Thank you! Layout for ${orderCode(d.order_id)} is approved and production can continue.` : 'We received your request. Our layout artist will send a new version.',
      });
      await reload();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <>
      <PageHeader title="Design Approval" subtitle="Review your layouts. Production only starts after you approve." />
      <Alert type={msg.type || 'info'}>{msg.text}</Alert>

      <h3 style={{ marginBottom: 10 }}>Waiting for your approval ({pending.length})</h3>
      {pending.length === 0 && <div className="card empty">Nothing to approve right now.</div>}
      {pending.map((d) => (
        <div className="card" key={d.design_id}>
          <div className="row-between">
            <div>
              <strong>{orderCode(d.order_id)}</strong> · layout v{d.version_no}
              <div className="muted" style={{ fontSize: 12 }}>File: {d.file_name} · uploaded by {d.uploaded_by_name}</div>
            </div>
            <div className="actions">
              <button className="btn ghost" onClick={() => setViewing(d)}>View</button>
              <button className="btn ghost" onClick={() => review(d, 'Revision Requested')} disabled={reviewingId === d.design_id}>{reviewingId === d.design_id ? 'Sending…' : 'Request changes'}</button>
              <button className="btn green" onClick={() => review(d, 'Approved')} disabled={reviewingId === d.design_id}>{reviewingId === d.design_id ? 'Saving…' : 'Approve layout'}</button>
            </div>
          </div>
        </div>
      ))}

      <h3 style={{ margin: '20px 0 10px' }}>History</h3>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Version</th><th>File</th><th>Status</th><th>Approved on</th><th></th></tr></thead>
            <tbody>
              {history.length === 0 && <tr><td colSpan={6} className="empty">No reviewed layouts yet.</td></tr>}
              {history.map((d) => (
                <tr key={d.design_id}>
                  <td className="bold">{orderCode(d.order_id)}</td><td>v{d.version_no}</td><td>{d.file_name}</td>
                  <td><StatusBadge status={d.approval_status} /></td><td>{formatDate(d.approved_date)}</td>
                  <td><button className="btn small ghost" onClick={() => setViewing(d)}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {viewing && (
        <DesignPreviewModal
          design={viewing}
          onClose={() => setViewing(null)}
          footer={
            viewing.approval_status === 'Pending' ? (
              <>
                <button className="btn ghost" onClick={() => { review(viewing, 'Revision Requested'); setViewing(null); }} disabled={reviewingId === viewing.design_id}>Request changes</button>
                <button className="btn green" onClick={() => { review(viewing, 'Approved'); setViewing(null); }} disabled={reviewingId === viewing.design_id}>Approve layout</button>
              </>
            ) : undefined
          }
        />
      )}
    </>
  );
}
