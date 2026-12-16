import http, { USE_MOCK } from './axios';
import { db, delay, fail, nextId } from './mockData';
import { todayISO } from '../utils/dateHelpers';

// GET /api/inventory/materials
export async function getMaterials() {
  if (USE_MOCK) return delay(db.materials);
  return http.get('/inventory/materials').then((r) => r.data);
}

// POST /api/inventory/materials
export async function addMaterial(data) {
  if (USE_MOCK) {
    if (!data.material_name?.trim()) return fail('Material name is required.');
    db.materials.push({
      material_id: nextId('material'),
      material_name: data.material_name,
      unit: data.unit || 'pcs',
      qty_on_hand: Number(data.qty_on_hand) || 0,
      reorder_level: Number(data.reorder_level) || 0,
    });
    return delay({ ok: true });
  }
  return http.post('/inventory/materials', data).then((r) => r.data);
}

// POST /api/inventory/stock-in   { material_id, qty_added, date_received, supplier }
// The server adds qty_added to qty_on_hand.
export async function stockIn(data) {
  if (USE_MOCK) {
    const m = db.materials.find((x) => x.material_id === Number(data.material_id));
    const qty = Number(data.qty_added);
    if (!m) return fail('Choose a material.');
    if (!(qty > 0)) return fail('Quantity must be greater than 0.');
    m.qty_on_hand += qty;
    db.stockIns.push({
      stock_in_id: nextId('stockIn'),
      material_id: m.material_id,
      qty_added: qty,
      date_received: data.date_received || todayISO(),
      supplier: data.supplier || '',
    });
    return delay({ ok: true });
  }
  return http.post('/inventory/stock-in', data).then((r) => r.data);
}

// POST /api/inventory/usage   { order_id, material_id, qty_used }
// Feature 5: the server subtracts qty_used from qty_on_hand automatically.
export async function logUsage(data) {
  if (USE_MOCK) {
    const m = db.materials.find((x) => x.material_id === Number(data.material_id));
    const qty = Number(data.qty_used);
    if (!m) return fail('Choose a material.');
    if (!(qty > 0)) return fail('Quantity used must be greater than 0.');
    if (qty > m.qty_on_hand) return fail(`Not enough stock. Only ${m.qty_on_hand} ${m.unit} on hand.`);
    m.qty_on_hand -= qty;
    db.materialUsage.push({
      usage_id: nextId('usage'),
      order_id: Number(data.order_id),
      material_id: m.material_id,
      qty_used: qty,
      usage_date: todayISO(),
    });
    return delay({ ok: true, low_stock: m.qty_on_hand <= m.reorder_level, material: m.material_name });
  }
  return http.post('/inventory/usage', data).then((r) => r.data);
}

// POST /api/inventory/stock-out { material_id, qty_used, note }
// The server subtracts qty_used from qty_on_hand for materials used manually.
export async function stockOut(data) {
  if (USE_MOCK) {
    const m = db.materials.find((x) => x.material_id === Number(data.material_id));
    const qty = Number(data.qty_used);
    if (!m) return fail('Choose a material.');
    if (!(qty > 0)) return fail('Quantity used must be greater than 0.');
    if (qty > m.qty_on_hand) return fail(`Not enough stock. Only ${m.qty_on_hand} ${m.unit} on hand.`);
    m.qty_on_hand -= qty;
    db.materialUsage.push({
      usage_id: nextId('usage'),
      order_id: null,
      material_id: m.material_id,
      qty_used: qty,
      usage_date: todayISO(),
      note: data.note || 'Manual stock deduction',
    });
    return delay({ ok: true, low_stock: m.qty_on_hand <= m.reorder_level, material: m.material_name });
  }
  return http.post('/inventory/stock-out', data).then((r) => r.data);
}

// GET /api/inventory/stock-in  (history)
export async function getStockInHistory() {
  if (USE_MOCK) {
    return delay(
      db.stockIns
        .map((s) => ({ ...s, material_name: db.materials.find((m) => m.material_id === s.material_id)?.material_name }))
        .reverse()
    );
  }
  return http.get('/inventory/stock-in').then((r) => r.data);
}

// GET /api/inventory/usage
export async function getUsageHistory() {
  if (USE_MOCK) {
    return delay(
      db.materialUsage
        .map((u) => ({
          ...u,
          material_name: db.materials.find((m) => m.material_id === u.material_id)?.material_name,
          unit: db.materials.find((m) => m.material_id === u.material_id)?.unit,
        }))
        .reverse()
    );
  }
  return http.get('/inventory/usage').then((r) => r.data);
}

// DELETE /api/inventory/materials/:id
export async function deleteMaterial(materialId) {
  if (USE_MOCK) {
    const id = Number(materialId);
    const index = db.materials.findIndex((m) => m.material_id === id);
    if (index === -1) return fail('Material not found.');
    db.materials.splice(index, 1);
    db.stockIns = db.stockIns.filter((s) => s.material_id !== id);
    db.materialUsage = db.materialUsage.filter((u) => u.material_id !== id);
    return delay({ ok: true });
  }
  return http.delete(`/inventory/materials/${materialId}`).then((r) => r.data);
}
