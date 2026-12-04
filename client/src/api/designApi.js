import http, { USE_MOCK } from './axios';
import { db, delay, fail, nextId } from './mockData';
import { todayISO } from '../utils/dateHelpers';

function enrichDesign(d) {
  const o = db.orders.find((x) => x.order_id === d.order_id);
  const c = db.customers.find((x) => x.customer_id === o?.customer_id);
  const up = db.users.find((u) => u.user_id === d.uploaded_by);
  return {
    ...d,
    customer_id: o?.customer_id,
    customer_name: c?.name || '—',
    uploaded_by_name: up ? `${up.firstname} ${up.lastname}` : '—',
    // Details shown in the "View" window. The real server should also send `file_url`
    // (the saved file under /uploads/designs) so the actual layout image can be shown.
    product_names: (o?.items || []).map((it) => db.products.find((p) => p.product_id === it.product_id)?.product_name).filter(Boolean),
    total_qty: (o?.items || []).reduce((s, it) => s + it.quantity, 0),
    order_notes: o?.notes || '',
  };
}

// GET /api/designs?order_id=1&customer_id=1
export async function getDesigns(params = {}) {
  if (USE_MOCK) {
    let list = db.designs.map(enrichDesign);
    if (params.order_id) list = list.filter((d) => d.order_id === Number(params.order_id));
    if (params.customer_id) list = list.filter((d) => d.customer_id === Number(params.customer_id));
    return delay(list.sort((a, b) => b.design_id - a.design_id));
  }
  return http.get('/designs', { params }).then((r) => r.data);
}

// POST /api/designs  (multipart/form-data: file, order_id)
// In mock mode we only keep the file name. The real server saves the file in /uploads/designs.
export async function uploadDesign({ order_id, file, uploaded_by }) {
  if (USE_MOCK) {
    if (!file) return fail('Choose a layout file to upload.');
    const version_no = db.designs.filter((d) => d.order_id === Number(order_id)).length + 1;
    db.designs
      .filter((d) => d.order_id === Number(order_id) && d.approval_status === 'Pending')
      .forEach((d) => {
        d.approval_status = 'Revision Requested';
        d.approved_date = null;
      });
    db.designs.push({
      design_id: nextId('design'),
      order_id: Number(order_id),
      uploaded_by,
      file_name: file.name,
      // temporary browser link so the uploaded picture can be previewed in mock mode
      file_url: URL.createObjectURL(file),
      file_type: file.type,
      version_no,
      approval_status: 'Pending',
      approved_date: null,
    });
    return delay({ ok: true });
  }
  const form = new FormData();
  form.append('file', file);
  form.append('order_id', order_id);
  return http.post('/designs', form).then((r) => r.data);
}

// PATCH /api/designs/:id/review  { approval_status: 'Approved' | 'Revision Requested' }
// Feature 4: the approval date is saved when approved. Printing cannot start until approved.
export async function reviewDesign(design_id, approval_status) {
  if (USE_MOCK) {
    const d = db.designs.find((x) => x.design_id === design_id);
    if (!d) return fail('Design not found.');
    if (d.approval_status !== 'Pending') return fail('This layout has already been reviewed.');
    if (!['Approved', 'Revision Requested'].includes(approval_status)) return fail('Choose Approved or Revision Requested.');

    const order = db.orders.find((o) => o.order_id === d.order_id);
    const currentUser = db.users.find((u) => u.username === 'customer');
    if (!order || order.customer_id !== currentUser?.customer_id) return fail('Design not found.');

    const latestVersion = Math.max(...db.designs.filter((x) => x.order_id === d.order_id).map((x) => x.version_no));
    if (d.version_no !== latestVersion) return fail('Please review the newest layout version instead.');
    d.approval_status = approval_status;
    d.approved_date = approval_status === 'Approved' ? todayISO() : null;
    return delay({ ok: true });
  }
  return http.patch(`/designs/${design_id}/review`, { approval_status }).then((r) => r.data);
}
