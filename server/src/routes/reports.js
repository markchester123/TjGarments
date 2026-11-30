import express from 'express';
import { pool } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { DEPARTMENTS, NOT_STARTED } from '../utils/constants.js';
import { loadOrders } from '../utils/orders.js';
import { dueState } from '../utils/dates.js';
import { baseUrl } from '../utils/files.js';

const router = express.Router();
const sum = (list, key) => list.reduce((s, o) => s + o[key], 0);

// GET /api/reports/dashboard
router.get('/dashboard', requireRole('admin'), asyncHandler(async (req, res) => {
  const all = await loadOrders(pool, { baseUrl: baseUrl(req) }); // newest first
  const active = all.filter((o) => !['Cancelled', 'Released'].includes(o.status));
  const live = all.filter((o) => o.status !== 'Cancelled');

  // pieces per production department (+ the ones that have not started)
  const deptPieces = { [NOT_STARTED]: 0 };
  DEPARTMENTS.forEach((d) => (deptPieces[d] = 0));
  for (const o of active) {
    deptPieces[NOT_STARTED] += o.not_started;
    DEPARTMENTS.forEach((d) => (deptPieces[d] += o.dept[d]));
  }

  const [lowStock] = await pool.query(
    'SELECT material_id, material_name, unit, qty_on_hand, reorder_level FROM material WHERE qty_on_hand <= reorder_level ORDER BY material_name'
  );

  res.json({
    totalActive: active.length,
    inProduction: active.filter((o) => o.in_production_qty > 0).length,
    collected: sum(live, 'paid'),
    outstanding: sum(live, 'balance'),
    deptPieces,
    recentOrders: all.slice(0, 6),
    overdue: active.filter((o) => dueState(o) === 'overdue'),
    dueSoon: active.filter((o) => dueState(o) === 'soon'),
    lowStock: lowStock.map((m) => ({ ...m, qty_on_hand: Number(m.qty_on_hand), reorder_level: Number(m.reorder_level) })),
  });
}));

// GET /api/reports/sales
router.get('/sales', requireRole('admin'), asyncHandler(async (req, res) => {
  const live = await loadOrders(pool, { where: "o.status <> 'Cancelled'", baseUrl: baseUrl(req) });
  const totalSales = sum(live, 'total_amount');
  const collected = sum(live, 'paid');

  const paymentStatus = { Paid: 0, Partial: 0, Unpaid: 0 };
  live.forEach((o) => (paymentStatus[o.payment_status] += 1));

  const byProduct = new Map();
  for (const o of live) {
    for (const it of o.items) {
      if (!byProduct.has(it.product_name)) byProduct.set(it.product_name, { product: it.product_name, pieces: 0, sales: 0 });
      const row = byProduct.get(it.product_name);
      row.pieces += it.quantity;
      row.sales += it.subtotal;
    }
  }

  res.json({
    totalSales,
    collected,
    outstanding: totalSales - collected,
    collectionRate: totalSales ? Math.round((collected / totalSales) * 100) : 0,
    piecesOrdered: sum(live, 'total_qty'),
    orderCount: live.length,
    paymentStatus,
    byProduct: [...byProduct.values()].sort((a, b) => b.sales - a.sales),
    orders: live,
  });
}));

export default router;
