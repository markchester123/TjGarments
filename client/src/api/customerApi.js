import http, { USE_MOCK } from './axios';
import { db, delay, fail, nextId } from './mockData';
import { enrichOrder } from './mockHelpers';

// GET /api/customers
// -> list with summary: orders, pieces, total_billed, paid, balance, account ("Has balance" | "Fully paid")
export async function getCustomers() {
  if (USE_MOCK) {
    const out = db.customers.map((c) => {
      const orders = db.orders
        .filter((o) => o.customer_id === c.customer_id && o.status !== 'Cancelled')
        .map(enrichOrder);
      const total_billed = orders.reduce((s, o) => s + o.total_amount, 0);
      const paid = orders.reduce((s, o) => s + o.paid, 0);
      const balance = orders.reduce((s, o) => s + o.balance, 0);
      return {
        ...c,
        orders: orders.length,
        pieces: orders.reduce((s, o) => s + o.total_qty, 0),
        total_billed,
        paid,
        balance,
        account: orders.length === 0 ? '—' : balance > 0 ? 'Has balance' : 'Fully paid',
      };
    });
    return delay(out);
  }
  return http.get('/customers').then((r) => r.data);
}

// GET /api/customers/:id
export async function getCustomer(id) {
  if (USE_MOCK) {
    const c = db.customers.find((x) => x.customer_id === Number(id));
    return c ? delay(c) : fail('Customer not found.');
  }
  return http.get(`/customers/${id}`).then((r) => r.data);
}

// POST /api/customers
export async function createCustomer(data) {
  if (USE_MOCK) {
    if (!data.name?.trim()) return fail('Customer name is required.');
    if (!data.username?.trim()) return fail('Username is required.');
    if (!data.password || data.password.length < 6) return fail('Password must be at least 6 characters.');
    if (db.users.some((u) => u.username.toLowerCase() === data.username.trim().toLowerCase())) return fail('Username is already taken.');
    const { username, password, ...customerData } = data;
    const customer = { customer_id: nextId('customer'), ...customerData };
    db.customers.push(customer);
    db.users.push({
      user_id: nextId('user'),
      customer_id: customer.customer_id,
      firstname: customer.name.slice(0, 50),
      lastname: '',
      username: username.trim(),
      password,
      role: 'customer',
      department: null,
      is_active: true,
    });
    return delay(customer);
  }
  return http.post('/customers', data).then((r) => r.data);
}
