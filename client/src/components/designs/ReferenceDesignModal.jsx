import Modal from '../common/Modal';

export default function ReferenceDesignModal({ order, onClose }) {
  const isImage = order?.reference_type?.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(order?.reference_url || '');
  const isPdf = order?.reference_type === 'application/pdf' || /\.pdf$/i.test(order?.reference_url || '');

  return (
    <Modal
      title="Customer reference design"
      onClose={onClose}
      wide
      footer={<button className="btn ghost" onClick={onClose}>Close</button>}
    >
      <div className="design-view">
        <div className="design-frame">
          {isImage && <img src={order.reference_url} alt="Customer reference design" />}
          {isPdf && <iframe src={order.reference_url} title="Customer reference design PDF" />}
          {!isImage && !isPdf && (
            <div className="muted" style={{ textAlign: 'center' }}>
              {order?.reference_url || order?.reference_file ? 'This reference file cannot be previewed in the page.' : 'No reference design was attached to this order.'}
            </div>
          )}
        </div>
        <div className="design-info">
          <div className="summary-line"><span className="muted">Purpose</span><strong>Layout reference only</strong></div>
          <div className="summary-line"><span className="muted">File</span><span>{order.reference_file || 'Reference design'}</span></div>
          <div className="muted" style={{ fontSize: 12, marginTop: 12 }}>
            This is a guide for creating the production layout. It does not replace the layout approval process.
          </div>
          {order.reference_url && <a className="btn small ghost mt" href={order.reference_url} target="_blank" rel="noreferrer">Open full size</a>}
        </div>
      </div>
    </Modal>
  );
}
