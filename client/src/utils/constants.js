// Shared constants used across the whole app

export const STAGES = [
  'Pending',
  'Layout',
  'Printing',
  'Cutting',
  'Sewing',
  'Finishing',
  'QC',
  'Ready',
];
export const ROLES = {
  ADMIN: 'admin',
  STAFF: 'staff',
  PRODUCTION: 'production',
  CUSTOMER: 'customer',
};

export const ROLE_LABELS = {
  admin: 'Admin',
  staff: 'Staff',
  production: 'Production Staff',
  customer: 'Customer',
};

// Production departments. Order matters: pieces move left to right.
// Every order starts as "Not started"; the first department (Cutting) receives from it.
export const DEPARTMENTS = ['Cutting', 'Printing', 'Sewing', 'Finishing', 'Ready'];
export const DEPT_LABELS = { Ready: 'Ready for release' };

// Order status values (shown on the Orders page)
export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed', 'Released', 'Cancelled'];

export const ORDER_CHANNELS = ['Walk-in'];
export const PAYMENT_TERMS = ['Cash', 'Credit'];
export const PAYMENT_METHODS = ['Cash', 'GCash', 'Bank Transfer', 'Check', 'Other'];
export const CUSTOMER_TYPES = ['Private', 'Government', 'Company', 'School', 'Other'];
export const SIZE_LABELS = ['S', 'M', 'L', 'XL', '2XL'];

// Normal production lead time (feature 2): 2-3 weeks. We warn below 14 days.
export const LEAD_TIME_DAYS = 14;
// An order due within this many days turns "due soon"
export const DUE_SOON_DAYS = 3;

// Which sidebar links each role can see
export const MENU_BY_ROLE = {
  admin: [
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/orders', label: 'Orders' },
    { to: '/admin/production', label: 'Production' },
    { to: '/admin/designs', label: 'Designs' },
    { to: '/admin/inventory', label: 'Inventory' },
    { to: '/admin/customers', label: 'Customers' },
    { to: '/admin/payments', label: 'Payments' },
    { to: '/admin/reports', label: 'Reports' },
    { to: '/admin/users', label: 'Users' },
    { to: '/admin/account', label: 'My Account' },
  ],
  staff: [
    { to: '/admin/orders', label: 'Orders' },
    { to: '/admin/price-calculator', label: 'Price Calculator' },
    { to: '/admin/customers', label: 'Customers' },
    { to: '/admin/payments', label: 'Payments' },
    { to: '/admin/account', label: 'My Account' },
  ],
  production: [
    { to: '/admin/production', label: 'Job Orders' },
    { to: '/admin/designs', label: 'Designs' },
    { to: '/admin/inventory', label: 'Inventory' },
    { to: '/admin/account', label: 'My Account' },
  ],
  customer: [
    { to: '/portal', label: 'Catalog', end: true },
    { to: '/portal/place-order', label: 'Place Order' },
    { to: '/portal/my-orders', label: 'My Orders' },
    { to: '/portal/design-approval', label: 'Design Approval' },
    { to: '/portal/account', label: 'My Account' },
  ],
};

// Where each role lands after login
export const HOME_BY_ROLE = {
  admin: '/admin',
  staff: '/admin/orders',
  production: '/admin/production',
  customer: '/portal',
};
