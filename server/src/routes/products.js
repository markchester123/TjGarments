import express from 'express';
import { pool } from '../db.js';
import { asyncHandler } from '../utils/http.js';

const router = express.Router();

const CATALOG_PRODUCTS = [
  { product_name: 'PE Uniform', category: 'Garment', tiers: [{ min_qty: 1, unit_price: 600 }] },
  { product_name: 'Jersey Set', category: 'Garment', tiers: [{ min_qty: 1, unit_price: 600 }] },
  { product_name: 'Teacher Uniform', category: 'Garment', tiers: [{ min_qty: 1, unit_price: 495 }] },
  { product_name: 'Embroidered Polo Shirt', category: 'Garment', tiers: [{ min_qty: 1, unit_price: 580 }] },
  { product_name: 'Jersey (per piece)', category: 'Garment', tiers: [{ min_qty: 1, unit_price: 480 }] },
];

async function syncCatalog(conn) {
  for (const item of CATALOG_PRODUCTS) {
    const [existing] = await conn.query(
      'SELECT product_id FROM product WHERE LOWER(product_name) = LOWER(?) LIMIT 1',
      [item.product_name]
    );

    let productId;
    if (existing.length) {
      productId = existing[0].product_id;
      await conn.query(
        'UPDATE product SET category = ?, is_active = 1 WHERE product_id = ?',
        [item.category, productId]
      );
    } else {
      const [result] = await conn.query(
        'INSERT INTO product (product_name, category, is_active) VALUES (?, ?, 1)',
        [item.product_name, item.category]
      );
      productId = result.insertId;
    }

    await conn.query('DELETE FROM price_list WHERE product_id = ?', [productId]);
    for (const tier of item.tiers) {
      await conn.query(
        'INSERT INTO price_list (product_id, min_qty, unit_price) VALUES (?, ?, ?)',
        [productId, tier.min_qty, tier.unit_price]
      );
    }
  }
}

// GET /api/products -> [{ product_id, product_name, category, is_active, tiers: [{ min_qty, unit_price }] }]
router.get('/', asyncHandler(async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await syncCatalog(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }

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
