import mysql from 'mysql2/promise';
import { config } from './config.js';

// dateStrings : DATE columns come back as "2026-11-28" (the React app expects that, not JS Date objects)
// decimalNumbers : DECIMAL columns (money) come back as numbers instead of strings
export const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  decimalNumbers: true,
});

// Runs fn(connection) inside a transaction: commit on success, roll back if it throws.
export async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      /* connection already gone */
    }
    throw err;
  } finally {
    conn.release();
  }
}
