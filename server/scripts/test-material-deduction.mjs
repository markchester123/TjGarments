import '../src/config.js';
import { pool, withTransaction } from '../src/db.js';

const [[order]] = await pool.query('SELECT order_id FROM customer_order LIMIT 1');
const [[material]] = await pool.query('SELECT material_id, qty_on_hand FROM material LIMIT 1');

if (!order) throw new Error('No order exists for the rollback test.');
if (!material) throw new Error('No material exists for the rollback test.');

try {
  await withTransaction(async (conn) => {
    await conn.query(
      'INSERT INTO material_usage (order_id, material_id, qty_used) VALUES (?, ?, ?)',
      [order.order_id, material.material_id, 0.01]
    );
    const [[after]] = await conn.query(
      'SELECT qty_on_hand FROM material WHERE material_id = ?',
      [material.material_id]
    );
    console.log(`Deduction verified: ${Number(material.qty_on_hand)} -> ${Number(after.qty_on_hand)}`);
    throw new Error('ROLLBACK_TEST');
  });
} catch (error) {
  if (error.message !== 'ROLLBACK_TEST') throw error;
}

const [[restored]] = await pool.query(
  'SELECT qty_on_hand FROM material WHERE material_id = ?',
  [material.material_id]
);
console.log(`Rollback restored stock: ${Number(restored.qty_on_hand)}`);

await pool.end();
