import express from 'express';
import { pool, withTransaction } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { loadDesigns } from '../utils/designs.js';
import { baseUrl, checkUpload, randomTag, removeUpload, safeFileName, saveUpload, uploadMemory } from '../utils/files.js';

const router = express.Router();

// GET /api/designs?order_id=1&customer_id=1   (customers only ever get their own)
router.get('/', requireRole('admin', 'staff', 'production', 'customer'), asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.user.role === 'customer') {
    where.push('o.customer_id = ?');
    params.push(req.user.customer_id);
  } else if (req.query.customer_id) {
    where.push('o.customer_id = ?');
    params.push(Number(req.query.customer_id));
  }
  if (req.query.order_id) {
    where.push('d.order_id = ?');
    params.push(Number(req.query.order_id));
  }
  res.json(await loadDesigns(pool, { where: where.join(' AND ') || '1=1', params, baseUrl: baseUrl(req) }));
}));

// POST /api/designs  (multipart: file, order_id) -> a new layout version, waiting for approval
router.post('/', requireRole('admin', 'staff', 'production'), uploadMemory.single('file'), asyncHandler(async (req, res) => {
  const file = checkUpload(req.file, 'Choose a layout file to upload.');
  const order_id = Number(req.body?.order_id);
  if (!order_id) throw new HttpError(400, 'Choose the order this layout is for.');

  await withTransaction(async (conn) => {
    const [[o]] = await conn.query('SELECT order_id, status FROM customer_order WHERE order_id = ? FOR UPDATE', [order_id]);
    if (!o) throw new HttpError(404, 'Order not found.');
    if (['Cancelled', 'Released'].includes(o.status)) throw new HttpError(400, `This order is ${o.status.toLowerCase()}.`);

    const [[v]] = await conn.query('SELECT COALESCE(MAX(version_no), 0) + 1 AS next_version FROM design WHERE order_id = ?', [order_id]);
    const name = `order${order_id}_v${v.next_version}_${randomTag()}_${safeFileName(file.originalname)}`;
    const rel = await saveUpload('designs', name, file.buffer);
    try {
      await conn.query(
        "INSERT INTO design (order_id, uploaded_by, file_path, version_no, approval_status) VALUES (?, ?, ?, ?, 'Pending')",
        [order_id, req.user.user_id, rel, v.next_version]
      );
    } catch (err) {
      await removeUpload(rel);
      throw err;
    }
  });
  res.status(201).json({ ok: true });
}));

// PATCH /api/designs/:id/review  { approval_status: 'Approved' | 'Revision Requested' }
// Only the customer who owns the order. The database trigger saves / clears approved_date.
router.patch('/:id/review', requireRole('customer'), asyncHandler(async (req, res) => {
  const status = req.body?.approval_status;
  if (!['Approved', 'Revision Requested'].includes(status)) throw new HttpError(400, 'Choose Approved or Revision Requested.');

  const [[d]] = await pool.query(
    'SELECT d.design_id, o.customer_id FROM design d JOIN customer_order o ON o.order_id = d.order_id WHERE d.design_id = ?',
    [Number(req.params.id)]
  );
  if (!d || d.customer_id !== req.user.customer_id) throw new HttpError(404, 'Design not found.');

  await pool.query('UPDATE design SET approval_status = ? WHERE design_id = ?', [status, d.design_id]);
  res.json({ ok: true });
}));

export default router;
