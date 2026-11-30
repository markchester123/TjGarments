import express from 'express';
import { pool } from '../db.js';
import { asyncHandler } from '../utils/http.js';

const router = express.Router();

// GET /api/products -> [{ product_id, product_name, category, is_active, tiers: [{ min_qty, unit_price }] }]
router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.product_id, p.product_name, p.category, pl.min_qty, pl.unit_price
       FROM product p LEFT JOIN price_list pl ON pl.product_id = p.product_id
      WHERE p.is_active = 1
      ORDER BY p.product_id, pl.min_qty`
  );
  const products = new Map();
  for (const r of rows) {
    if (!products.has(r.product_id)) {
      products.set(r.product_id, { product_id: r.product_id, product_name: r.product_name, category: r.category, is_active: true, tiers: [] });
    }
    if (r.min_qty !== null) products.get(r.product_id).tiers.push({ min_qty: r.min_qty, unit_price: Number(r.unit_price) });
  }
  res.json([...products.values()]);
}));

export default router;
