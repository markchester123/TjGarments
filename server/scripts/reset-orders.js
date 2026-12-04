import '../src/config.js';
import { pool } from '../src/db.js';

const execute = process.argv.includes('--execute');
const tableNames = [
  'item_size',
  'notification',
  'payment',
  'production_transfer',
  'material_usage',
  'order_dept_qty',
  'design',
  'order_item',
  'customer_order',
];

try {
  const counts = [];
  for (const table of tableNames) {
    const [exists] = await pool.query(
      'SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?',
      [table]
    );
    if (Number(exists[0].count) === 0) continue;
    const [[row]] = await pool.query(`SELECT COUNT(*) AS count FROM \`${table}\``);
    counts.push(`${table}: ${row.count}`);
  }

  console.log(counts.join('\n'));

  if (!execute) {
    console.log('\nPreview only. Run with --execute to delete all order data.');
    await pool.end();
    process.exit(0);
  }

  await pool.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const table of tableNames) {
    const [exists] = await pool.query(
      'SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?',
      [table]
    );
    if (Number(exists[0].count) > 0) await pool.query(`DELETE FROM \`${table}\``);
  }
  await pool.query('ALTER TABLE customer_order AUTO_INCREMENT = 1');
  await pool.query('SET FOREIGN_KEY_CHECKS = 1');

  console.log('\nAll order data deleted. customer_order IDs reset to 1.');
} catch (err) {
  await pool.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
