import { displayFileName, mimeFromName } from './files.js';

/**
 * Loads layouts (designs) with the extra details the React "View" window shows:
 * customer, uploader, products on the order, notes, and a file_url for the picture.
 */
export async function loadDesigns(db, { where = '1=1', params = [], baseUrl = '' } = {}) {
  const [rows] = await db.query(
    `SELECT d.design_id, d.order_id, d.uploaded_by, d.file_path, d.version_no, d.approval_status, d.approved_date,
            o.customer_id, o.notes AS order_notes, c.name AS customer_name,
            CONCAT_WS(' ', u.firstname, u.lastname) AS uploaded_by_name
       FROM design d
       JOIN customer_order o ON o.order_id = d.order_id
       JOIN customers c ON c.customer_id = o.customer_id
       LEFT JOIN users u ON u.user_id = d.uploaded_by
      WHERE ${where}
      ORDER BY d.design_id DESC`,
    params
  );
  if (rows.length === 0) return [];

  const orderIds = [...new Set(rows.map((r) => r.order_id))];
  const [items] = await db.query(
    `SELECT i.order_id, i.quantity, p.product_name
       FROM order_item i JOIN product p ON p.product_id = i.product_id
      WHERE i.order_id IN (?) ORDER BY i.item_id`,
    [orderIds]
  );
  const byOrder = new Map();
  for (const i of items) {
    if (!byOrder.has(i.order_id)) byOrder.set(i.order_id, []);
    byOrder.get(i.order_id).push(i);
  }

  return rows.map((r) => {
    const orderItems = byOrder.get(r.order_id) || [];
    return {
      design_id: r.design_id,
      order_id: r.order_id,
      customer_id: r.customer_id,
      customer_name: r.customer_name,
      uploaded_by: r.uploaded_by,
      uploaded_by_name: r.uploaded_by_name || '—',
      file_path: r.file_path,
      file_name: displayFileName(r.file_path),
      file_url: r.file_path
        ? (/^https?:\/\//i.test(r.file_path) ? r.file_path : `${baseUrl}/${r.file_path}`)
        : null,
      file_type: mimeFromName(r.file_path),
      version_no: r.version_no,
      approval_status: r.approval_status,
      approved_date: r.approved_date,
      product_names: orderItems.map((i) => i.product_name),
      total_qty: orderItems.reduce((s, i) => s + Number(i.quantity), 0),
      order_notes: r.order_notes || '',
    };
  });
}
