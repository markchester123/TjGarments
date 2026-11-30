import express from 'express';
import { pool } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';

const router = express.Router();

// GET /api/notifications?customer_id=1  -> newest first   (customers only ever get their own)
router.get('/', requireRole('admin', 'staff', 'customer'), asyncHandler(async (req, res) => {
  const customerId = req.user.role === 'customer' ? req.user.customer_id : Number(req.query.customer_id);
  if (!customerId) return res.json([]);

  const [rows] = await pool.query(
    `SELECT notification_id AS id, customer_id, order_id, message, created_at AS created
       FROM notification WHERE customer_id = ? ORDER BY notification_id DESC`,
    [customerId]
  );
  res.json(rows);
}));

export default router;
