import '../src/config.js';
import { pool } from '../src/db.js';

const [existing] = await pool.query(
  'SELECT material_id, material_name, qty_on_hand, reorder_level FROM material WHERE LOWER(material_name) = LOWER(?)',
  ['fabric']
);

if (existing.length) {
  console.log(`Fabric already exists: ${existing[0].material_name} = ${existing[0].qty_on_hand}`);
} else {
  await pool.query(
    'INSERT INTO material (material_name, unit, qty_on_hand, reorder_level) VALUES (?, ?, ?, ?)',
    ['fabric', 'roll', 24, 2]
  );
  console.log('Added fabric inventory: 24 roll, reorder level 2');
}

const [usageTriggers] = await pool.query("SHOW TRIGGERS WHERE `Table` = 'material_usage'");
const usageTrigger = usageTriggers.find((trigger) => trigger.Trigger === 'trg_material_usage_ai');
console.log(usageTrigger ? 'Material usage trigger is installed.' : 'WARNING: material usage trigger is missing.');

await pool.end();
