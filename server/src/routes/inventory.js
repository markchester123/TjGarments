import express from 'express';
import { pool, withTransaction } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { clean } from '../utils/format.js';
import { deductMaterialForUsage, hasMaterialUsageTrigger } from '../utils/inventory.js';

const router = express.Router();

const asNumbers = (m) => ({ ...m, qty_on_hand: Number(m.qty_on_hand), reorder_level: Number(m.reorder_level) });

// GET /api/inventory/materials
router.get('/materials', requireRole('admin', 'production'), asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT material_id, material_name, unit, qty_on_hand, reorder_level FROM material ORDER BY material_name');
  res.json(rows.map(asNumbers));
}));

// POST /api/inventory/materials  { material_name, unit, qty_on_hand, reorder_level }
router.post('/materials', requireRole('admin'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = clean(b.material_name, 100);
  if (!name) throw new HttpError(400, 'Material name is required.');
  const qty = Number(b.qty_on_hand) || 0;
  const reorder = Number(b.reorder_level) || 0;
  if (qty < 0 || reorder < 0) throw new HttpError(400, 'Quantities cannot be negative.');
  try {
    await pool.query('INSERT INTO material (material_name, unit, qty_on_hand, reorder_level) VALUES (?, ?, ?, ?)', [
      name,
      clean(b.unit, 20) || 'pcs',
      qty,
      reorder,
    ]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'A material with that name already exists.');
    throw err;
  }
  res.status(201).json({ ok: true });
}));

// POST /api/inventory/stock-in  { material_id, qty_added, date_received, supplier }
// Some databases have a trigger to update material.qty_on_hand; handle both schemas safely.
router.post('/stock-in', requireRole('admin'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const material_id = Number(b.material_id);
  const qty = Number(b.qty_added);
  if (!material_id) throw new HttpError(400, 'Choose a material.');
  if (!(qty > 0)) throw new HttpError(400, 'Quantity must be greater than 0.');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date_received || '')) ? b.date_received : null;

  await withTransaction(async (conn) => {
    const [[m]] = await conn.query('SELECT material_id FROM material WHERE material_id = ? FOR UPDATE', [material_id]);
    if (!m) throw new HttpError(400, 'Choose a material.');

    const [triggers] = await conn.query("SHOW TRIGGERS WHERE `Table` = 'stock_in'");
    const stockInTriggerExists = triggers.some((trigger) => trigger.Trigger === 'trg_stock_in_ai');

    await conn.query(
      'INSERT INTO stock_in (material_id, qty_added, date_received, supplier) VALUES (?, ?, COALESCE(?, CURDATE()), ?)',
      [material_id, qty, date, clean(b.supplier, 100)]
    );

    if (!stockInTriggerExists) {
      await conn.query('UPDATE material SET qty_on_hand = qty_on_hand + ? WHERE material_id = ?', [qty, material_id]);
    }
  });
  res.status(201).json({ ok: true });
}));

// GET /api/inventory/stock-in  (history, newest first)
router.get('/stock-in', requireRole('admin', 'production'), asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.stock_in_id, s.material_id, s.qty_added, s.date_received, s.supplier, m.material_name
       FROM stock_in s JOIN material m ON m.material_id = s.material_id
      ORDER BY s.stock_in_id DESC`
  );
  res.json(rows.map((r) => ({ ...r, qty_added: Number(r.qty_added) })));
}));

// GET /api/inventory/usage  (recent material deductions)
router.get('/usage', requireRole('admin', 'production'), asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.usage_id, u.order_id, u.material_id, u.qty_used, u.usage_date, m.material_name, m.unit
       FROM material_usage u JOIN material m ON m.material_id = u.material_id
      ORDER BY u.usage_id DESC
      LIMIT 100`
  );
  res.json(rows.map((r) => ({ ...r, qty_used: Number(r.qty_used) })));
}));

// POST /api/inventory/usage  { order_id, material_id, qty_used }
// The trigger may subtract qty_used, or the transaction does it directly.
router.post('/usage', requireRole('admin', 'production'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const material_id = Number(b.material_id);
  const order_id = Number(b.order_id);
  const qty = Number(b.qty_used);
  if (!material_id) throw new HttpError(400, 'Choose a material.');
  if (!(qty > 0)) throw new HttpError(400, 'Quantity used must be greater than 0.');

  const result = await withTransaction(async (conn) => {
    const [[ord]] = await conn.query('SELECT order_id FROM customer_order WHERE order_id = ?', [order_id]);
    if (!ord) throw new HttpError(400, 'Choose an order.');
    const [[m]] = await conn.query('SELECT material_name, unit, qty_on_hand, reorder_level FROM material WHERE material_id = ? FOR UPDATE', [material_id]);
    if (!m) throw new HttpError(400, 'Choose a material.');
    if (qty > Number(m.qty_on_hand)) throw new HttpError(400, `Not enough stock. Only ${Number(m.qty_on_hand)} ${m.unit} on hand.`);

    await conn.query(
      'INSERT INTO material_usage (order_id, material_id, qty_used) VALUES (?, ?, ?)',
      [order_id, material_id, qty]
    );
    const usageTriggerExists = await hasMaterialUsageTrigger(conn);
    await deductMaterialForUsage(conn, material_id, qty, usageTriggerExists);
    const left = Number(m.qty_on_hand) - qty;
    return { ok: true, low_stock: left <= Number(m.reorder_level), material: m.material_name };
  });
  res.status(201).json(result);
}));

// POST /api/inventory/stock-out  { material_id, qty_used, note }
router.post('/stock-out', requireRole('admin'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const material_id = Number(b.material_id);
  const qty = Number(b.qty_used);
  if (!material_id) throw new HttpError(400, 'Choose a material.');
  if (!(qty > 0)) throw new HttpError(400, 'Quantity used must be greater than 0.');

  const result = await withTransaction(async (conn) => {
    const [[m]] = await conn.query(
      'SELECT material_name, unit, qty_on_hand, reorder_level FROM material WHERE material_id = ? FOR UPDATE',
      [material_id]
    );
    if (!m) throw new HttpError(400, 'Choose a material.');
    if (qty > Number(m.qty_on_hand)) {
      throw new HttpError(400, `Not enough stock. Only ${Number(m.qty_on_hand)} ${m.unit} on hand.`);
    }

    await conn.query(
      'UPDATE material SET qty_on_hand = qty_on_hand - ? WHERE material_id = ? AND qty_on_hand >= ?',
      [qty, material_id, qty]
    );
    const left = Number(m.qty_on_hand) - qty;
    return { ok: true, low_stock: left <= Number(m.reorder_level), material: m.material_name };
  });
  res.status(201).json(result);
}));

// DELETE /api/inventory/materials/:id
router.delete('/materials/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const materialId = Number(req.params.id);
  if (!materialId) throw new HttpError(400, 'Choose a material.');

  await withTransaction(async (conn) => {
    const [[material]] = await conn.query(
      'SELECT material_id, material_name FROM material WHERE material_id = ? FOR UPDATE',
      [materialId]
    );
    if (!material) throw new HttpError(404, 'Material not found.');

    await conn.query('DELETE FROM material_usage WHERE material_id = ?', [materialId]);
    await conn.query('DELETE FROM stock_in WHERE material_id = ?', [materialId]);
    await conn.query('DELETE FROM material WHERE material_id = ?', [materialId]);
  });

  res.json({ ok: true });
}));

export default router;
