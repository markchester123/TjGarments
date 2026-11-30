import http, { USE_MOCK } from './axios';
import { db, delay } from './mockData';

// GET /api/products  ->  [{ product_id, product_name, category, is_active, tiers: [{ min_qty, unit_price }] }]
export async function getProducts() {
  if (USE_MOCK) return delay(db.products.filter((p) => p.is_active));
  return http.get('/products').then((r) => r.data);
}
