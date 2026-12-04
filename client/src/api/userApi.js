import http, { USE_MOCK } from './axios';
import { db, delay, fail, nextId } from './mockData';

const strip = ({ password: _pw, ...u }) => u;

// GET /api/users   (admin only)
export async function getUsers() {
  if (USE_MOCK) return delay(db.users.map(strip));
  return http.get('/users').then((r) => r.data);
}

// GET /api/users/departments
export async function getDepartments() {
  if (USE_MOCK) return delay(db.departments);
  return http.get('/users/departments').then((r) => r.data);
}

// POST /api/users   (admin creates Staff / Production Staff / Admin accounts)
export async function createUser(data) {
  if (USE_MOCK) {
    if (!data.username?.trim() || !data.password) return fail('Username and password are required.');
    if (db.users.some((u) => u.username === data.username)) return fail('Username is already taken.');
    const user = { user_id: nextId('user'), is_active: true, customer_id: null, department: null, ...data };
    db.users.push(user);
    return delay(strip(user));
  }
  return http.post('/users', data).then((r) => r.data);
}

// PATCH /api/users/:id/active   { is_active }
export async function setUserActive(id, is_active) {
  if (USE_MOCK) {
    const u = db.users.find((x) => x.user_id === id);
    if (!u) return fail('User not found.');
    u.is_active = is_active;
    return delay({ ok: true });
  }
  return http.patch(`/users/${id}/active`, { is_active }).then((r) => r.data);
}

// PATCH /api/users/:id/profile
export async function updateUserProfile(id, data) {
  if (USE_MOCK) {
    const taken = db.users.find((x) => x.username === data.username && x.user_id !== id);
    if (taken) return fail('Username is already taken.');
    const u = db.users.find((x) => x.user_id === id);
    if (!u) return fail('User not found.');
    u.firstname = data.firstname;
    u.lastname = data.lastname;
    u.username = data.username;
    if (data.password) u.password = data.password;
    return delay(strip(u));
  }
  return http.patch(`/users/${id}/profile`, data).then((r) => r.data);
}
