// The database stores roles as 'Admin' | 'Staff' | 'Production Staff' | 'Customer'.
// The React app uses 'admin' | 'staff' | 'production' | 'customer'.
const DB_TO_API = {
  Admin: 'admin',
  Staff: 'staff',
  'Production Staff': 'production',
  Customer: 'customer',
};
const API_TO_DB = Object.fromEntries(Object.entries(DB_TO_API).map(([db, api]) => [api, db]));

export const toApiRole = (dbRole) => {
  const key = String(dbRole || '').trim().toLowerCase();
  if (key === 'admin') return 'admin';
  if (key === 'staff') return 'staff';
  if (key === 'production staff' || key === 'production') return 'production';
  if (key === 'customer') return 'customer';
  return 'customer';
};
export const toDbRole = (apiRole) => API_TO_DB[apiRole] || null;
