import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { formatDate } from '../../utils/dateHelpers';
import { orderCode } from '../../utils/orderCode';

// Simple t-shirt drawing used when the real layout file is not available (mock data has file names only).
function SamplePreview({ design }) {
  return (
    <svg viewBox="0 0 300 260" className="design-sample" role="img" aria-label="Sample layout preview">
      <path d="M95 20 L60 35 L20 80 L50 105 L72 88 L72 235 L228 235 L228 88 L250 105 L280 80 L240 35 L205 20 Q150 55 95 20 Z" fill="#e8ecf5" stroke="#1c3560" strokeWidth="3" strokeLinejoin="round" />
      <text x="150" y="130" textAnchor="middle" fontSize="22" fontWeight="800" fill="#1c3560">TJ<tspan fill="#f58a1b">GARMENTS</tspan></text>
      <text x="150" y="156" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1c3560">{orderCode(design.order_id)} · layout v{design.version_no}</text>
      <text x="150" y="176" textAnchor="middle" fontSize="10" fill="#6b7280">{(design.product_names || []).join(', ')}</text>
    </svg>
  );
}

// "View" window: shows the layout/design the shop made for a customer order.
export default function DesignPreviewModal({ design, onClose, footer }) {
  const isImage = design.file_url && (design.file_type?.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(design.file_name));
  const isPdf = design.file_url && (design.file_type === 'application/pdf' || /\.pdf$/i.test(design.file_name));

  return (
    <Modal title={`${orderCode(design.order_id)} · layout v${design.version_no}`} onClose={onClose} wide footer={footer || <button className="btn ghost" onClick={onClose}>Close</button>}>
      <div className="design-view">
        <div className="design-frame">
          {isImage && <img src={design.file_url} alt={`Layout ${design.file_name}`} />}
          {isPdf && <iframe src={design.file_url} title={design.file_name} />}
          {!isImage && !isPdf && (
            <>
              <SamplePreview design={design} />
              <div className="muted design-note">The actual layout picture is not stored in this demo data. Uploaded layouts appear here.</div>
            </>
          )}
        </div>
        <div className="design-info">
          <div className="summary-line"><span className="muted">Status</span><StatusBadge status={design.approval_status} /></div>
          <div className="summary-line"><span className="muted">File</span><span>{design.file_name}</span></div>
          <div className="summary-line"><span className="muted">Uploaded by</span><span>{design.uploaded_by_name}</span></div>
          <div className="summary-line"><span className="muted">Product</span><span>{(design.product_names || []).join(', ') || '—'}</span></div>
          <div className="summary-line"><span className="muted">Quantity</span><span>{design.total_qty} pcs</span></div>
          <div className="summary-line"><span className="muted">Approved on</span><span>{formatDate(design.approved_date)}</span></div>
          {design.order_notes && <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>Order notes: {design.order_notes}</div>}
          {design.file_url && <a className="btn small ghost mt" href={design.file_url} target="_blank" rel="noreferrer">Open full size</a>}
        </div>
      </div>
    </Modal>
  );
}
