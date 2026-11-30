import { SIZE_LABELS } from './constants';
import { computeSubtotal, sumOrderTotal } from './pricing';

// Helpers for the order form rows used by <ItemsEditor />
// A row looks like: { key, product_id: '3', quantity: '75', sizes: { S: '', M: '35', L: '25' } }

let keyCounter = 0;
export function newItem(product_id = '') {
  keyCounter += 1;
  const sizes = {};
  SIZE_LABELS.forEach((s) => (sizes[s] = ''));
  return { key: `row-${keyCounter}`, product_id: String(product_id || ''), quantity: '', sizes };
}

// Convert form rows into the payload the API expects
export function itemsToPayload(items) {
  return items
    .filter((i) => i.product_id && Number(i.quantity) > 0)
    .map((i) => ({
      product_id: Number(i.product_id),
      quantity: Number(i.quantity),
      sizes: Object.entries(i.sizes || {})
        .filter(([, q]) => Number(q) > 0)
        .map(([size_label, q]) => ({ size_label, quantity: Number(q) })),
    }));
}

export function itemsTotal(items, products) {
  const lines = items
    .map((i) => {
      const p = products.find((x) => x.product_id === Number(i.product_id));
      return p ? { subtotal: computeSubtotal(p, i.quantity) } : null;
    })
    .filter(Boolean);
  return sumOrderTotal(lines);
}

export function sizesTotal(item) {
  return Object.values(item.sizes || {}).reduce((s, q) => s + (Number(q) || 0), 0);
}
