import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { pool } from '../db.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { toApiRole } from '../utils/roles.js';

// Reads the "Authorization: Bearer <token>" header and sets req.user.
// The user is re-read from the database on every request, so a disabled account
// is locked out immediately and role changes take effect without logging in again.
export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in first.');

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }

  const [rows] = await pool.query('SELECT user_id, role, customer_id, is_active FROM users WHERE user_id = ?', [payload.user_id]);
  const u = rows[0];
  if (!u) throw new HttpError(401, 'Your session has expired. Please log in again.');
  if (!u.is_active) throw new HttpError(403, 'This account is disabled. Contact the admin.');

  req.user = { user_id: u.user_id, role: toApiRole(u.role), customer_id: u.customer_id };
  next();
});

// requireRole('admin', 'staff') -> only those roles may use the route
export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'You do not have permission to do that.'));
