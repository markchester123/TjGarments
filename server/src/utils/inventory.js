export async function hasMaterialUsageTrigger(conn) {
  const [triggers] = await conn.query("SHOW TRIGGERS WHERE `Table` = 'material_usage'");
  return triggers.some((trigger) => trigger.Trigger === 'trg_material_usage_ai');
}

export async function deductMaterialForUsage(conn, materialId, qty, triggerExists) {
  if (triggerExists) return;

  const [result] = await conn.query(
    'UPDATE material SET qty_on_hand = qty_on_hand - ? WHERE material_id = ? AND qty_on_hand >= ?',
    [qty, materialId, qty]
  );
  if (result.affectedRows !== 1) {
    throw new Error('Not enough stock while recording material usage.');
  }
}
