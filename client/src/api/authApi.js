import http, { USE_MOCK } from './axios';
import { db, delay, fail, nextId } from './mockData';

// POST /api/auth/login  ->  { user, token }
export async function login(username, password) {
  if (USE_MOCK) {
    const u = db.users.find((x) => x.username === username && x.password === password);
    if (!u) return fail('Invalid username or password.');
    if (!u.is_active) return fail('This account is disabled. Contact the admin.');
    const { password: _pw, ...user } = u;
    return delay({ user, token: 'mock-token-' + u.user_id });
  }
  return http.post('/auth/login', { username, password }).then((r) => r.data);
}

// POST /api/auth/register  (customers only)  ->  { user, token }
export async function registerCustomer(data) {
  if (USE_MOCK) {
    if (db.users.some((u) => u.username === data.username)) return fail('Username is already taken.');
    const customer = {
      customer_id: nextId('customer'),
      name: data.name,
      customer_type: data.customer_type || 'Private',
      address: data.address || '',
      contact_no: data.contact_no || '',
      fb_name: data.fb_name || '',
      email: data.email || '',
    };
    db.customers.push(customer);
    const user = {
      user_id: nextId('user'),
      firstname: data.firstname,
      lastname: data.lastname,
      username: data.username,
      password: data.password,
      role: 'customer',
      department: null,
      customer_id: customer.customer_id,
      is_active: true,
    };
    db.users.push(user);
    const { password: _pw, ...safe } = user;
    return delay({ user: safe, token: 'mock-token-' + user.user_id });
  }
  return http.post('/auth/register', data).then((r) => r.data);
}
