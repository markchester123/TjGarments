// Feature 1: automatic price computation with bulk price tiers.
// A product looks like: { product_id, product_name, tiers: [{ min_qty: 1, unit_price: 450 }, { min_qty: 50, unit_price: 400 }] }
// This mirrors the Price List table (product_id, min_qty, unit_price).

function sortedTiers(product) {
  return [...(product?.tiers || [])].sort((a, b) => a.min_qty - b.min_qty);
}

// Highest tier whose min_qty is <= quantity
export function getTier(product, quantity) {
  const qty = Number(quantity) || 0;
  let found = null;
  for (const t of sortedTiers(product)) {
    if (qty >= t.min_qty) found = t;
  }
  return found || sortedTiers(product)[0] || null;
}

export function getUnitPrice(product, quantity) {
  return getTier(product, quantity)?.unit_price ?? 0;
}

export function computeSubtotal(product, quantity) {
  return getUnitPrice(product, quantity) * (Number(quantity) || 0);
}

// The next bulk tier above the current quantity (or null)
export function getNextTier(product, quantity) {
  const qty = Number(quantity) || 0;
  return sortedTiers(product).find((t) => t.min_qty > qty) || null;
}

// Regular price = the lowest tier. Bulk price = the best (last) tier.
export function getRegularTier(product) {
  return sortedTiers(product)[0] || null;
}
export function getBulkTier(product) {
  const t = sortedTiers(product);
  return t.length > 1 ? t[t.length - 1] : null;
}

export function sumOrderTotal(items) {
  return items.reduce((s, it) => s + (Number(it.subtotal) || 0), 0);
}
