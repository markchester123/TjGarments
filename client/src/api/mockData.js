// ---------------------------------------------------------------------------
// MOCK DATABASE (temporary)
// Used while the backend does not exist yet. When your Node/MySQL server is
// ready, set VITE_USE_MOCK=false in client/.env and this file is no longer used.
// Everything lives in memory: refreshing the browser resets the data.
// Field names follow the tables in your ERD.
// ---------------------------------------------------------------------------
import { daysFromNow } from '../utils/dateHelpers';

export const db = {
  users: [
    { user_id: 1, firstname: 'Teresita', lastname: 'Parado', username: 'admin', password: 'admin123', role: 'admin', department: null, customer_id: null, is_active: true },
    { user_id: 2, firstname: 'Blessed', lastname: 'Malinao', username: 'staff', password: 'staff123', role: 'staff', department: null, customer_id: null, is_active: true },
    { user_id: 3, firstname: 'Juan', lastname: 'Dela Cruz', username: 'production', password: 'prod123', role: 'production', department: 'Sewing', customer_id: null, is_active: true },
    { user_id: 4, firstname: 'Maria', lastname: 'Santos', username: 'customer', password: 'cust123', role: 'customer', department: null, customer_id: 1, is_active: true },
  ],

  departments: ['Layout', 'Printing', 'Cutting', 'Sewing', 'Finishing', 'QC'],

  customers: [
    { customer_id: 1, name: 'Davao City High School', customer_type: 'School', address: 'Davao City', contact_no: '09171230001', fb_name: 'DCHS Official', email: 'dchs@example.com' },
    { customer_id: 2, name: 'Mindanao Sports Club', customer_type: 'Company', address: 'Tagum City', contact_no: '09171230002', fb_name: 'Mindanao Sports', email: 'msc@example.com' },
    { customer_id: 3, name: 'Santos Trading', customer_type: 'Company', address: 'Tagum City', contact_no: '09171230003', fb_name: '', email: 'santos@example.com' },
    { customer_id: 4, name: 'Barangay Matina', customer_type: 'Government', address: 'Matina, Davao City', contact_no: '09171230004', fb_name: '', email: '' },
    { customer_id: 5, name: 'Reyes Dental Clinic', customer_type: 'Company', address: 'Tagum City', contact_no: '09171230005', fb_name: 'Reyes Dental', email: '' },
    { customer_id: 6, name: 'Lopez Catering', customer_type: 'Private', address: 'Magugpo, Tagum', contact_no: '09171230006', fb_name: 'Lopez Catering', email: '' },
    { customer_id: 7, name: 'St. Mary Academy', customer_type: 'School', address: 'Tagum City', contact_no: '09171230007', fb_name: 'St Mary Academy', email: '' },
  ],

  // Product + Price List tables combined: each product has its price tiers
  products: [
    { product_id: 1, product_name: 'School Uniform', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 450 }, { min_qty: 50, unit_price: 400 }] },
    { product_id: 2, product_name: 'Jersey Set', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 600 }] },
    { product_id: 3, product_name: 'Polo Shirt', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 380 }, { min_qty: 50, unit_price: 340 }] },
    { product_id: 4, product_name: 'Event T-Shirt', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 220 }, { min_qty: 100, unit_price: 190 }] },
    { product_id: 5, product_name: 'Scrub Suit', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 520 }, { min_qty: 50, unit_price: 470 }] },
    { product_id: 6, product_name: 'Apron', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 260 }, { min_qty: 50, unit_price: 240 }] },
    { product_id: 7, product_name: 'PE Uniform', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 600 }] },
    { product_id: 8, product_name: 'Lanyard', category: 'Lanyard', is_active: true, tiers: [{ min_qty: 1, unit_price: 35 }, { min_qty: 100, unit_price: 28 }] },
    { product_id: 9, product_name: 'Tarpaulin (per piece)', category: 'Tarpaulin', is_active: true, tiers: [{ min_qty: 1, unit_price: 350 }, { min_qty: 5, unit_price: 320 }] },
    { product_id: 10, product_name: 'Custom Mug', category: 'Other', is_active: true, tiers: [{ min_qty: 1, unit_price: 120 }, { min_qty: 24, unit_price: 95 }] },
    { product_id: 11, product_name: 'Teacher Uniform', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 495 }] },
    { product_id: 12, product_name: 'Embroidered Polo Shirt', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 580 }] },
    { product_id: 13, product_name: 'Jersey (per piece)', category: 'Garment', is_active: true, tiers: [{ min_qty: 1, unit_price: 480 }] },
  ],

  // Customer Order table + its Order Items and Item Sizes nested inside
  // `dept` = how many pieces are currently in each production department (Cutting -> Ready).
  // Pieces that are in no department yet are "Not started". `status` is derived from these counts.
  orders: [
    { order_id: 1036, customer_id: 7, created_by: 2, order_channel: 'Walk-in', payment_terms: 'Cash', po_number: '', order_date: daysFromNow(-9), due_date: daysFromNow(12), status: 'In Progress', dept: { Cutting: 10, Printing: 0, Sewing: 50, Finishing: 30, Ready: 0 }, notes: '',
      items: [{ item_id: 1, product_id: 7, quantity: 90, unit_price: 310, subtotal: 27900, sizes: [{ size_label: 'S', quantity: 30 }, { size_label: 'M', quantity: 40 }, { size_label: 'L', quantity: 20 }] }] },
    { order_id: 1037, customer_id: 6, created_by: 2, order_channel: 'Facebook', payment_terms: 'Cash', po_number: '', order_date: daysFromNow(-14), due_date: daysFromNow(3), status: 'Completed', dept: { Cutting: 0, Printing: 0, Sewing: 0, Finishing: 0, Ready: 30 }, notes: 'Embroidered logo on chest.',
      items: [{ item_id: 2, product_id: 6, quantity: 30, unit_price: 260, subtotal: 7800, sizes: [] }] },
    { order_id: 1038, customer_id: 5, created_by: 2, order_channel: 'Call', payment_terms: 'Cash', po_number: '', order_date: daysFromNow(-15), due_date: daysFromNow(4), status: 'Completed', dept: { Cutting: 0, Printing: 0, Sewing: 0, Finishing: 0, Ready: 15 }, notes: '',
      items: [{ item_id: 3, product_id: 5, quantity: 15, unit_price: 520, subtotal: 7800, sizes: [{ size_label: 'M', quantity: 8 }, { size_label: 'L', quantity: 7 }] }] },
    { order_id: 1039, customer_id: 4, created_by: 1, order_channel: 'Email', payment_terms: 'Credit', po_number: 'PO-2026-118', order_date: daysFromNow(-10), due_date: daysFromNow(-2), status: 'Pending', dept: { Cutting: 0, Printing: 0, Sewing: 0, Finishing: 0, Ready: 0 }, notes: 'Government order. Needs PO on release.',
      items: [{ item_id: 4, product_id: 4, quantity: 200, unit_price: 190, subtotal: 38000, sizes: [{ size_label: 'M', quantity: 100 }, { size_label: 'L', quantity: 100 }] }] },
    { order_id: 1040, customer_id: 3, created_by: 2, order_channel: 'Walk-in', payment_terms: 'Cash', po_number: '', order_date: daysFromNow(-8), due_date: daysFromNow(10), status: 'In Progress', dept: { Cutting: 45, Printing: 15, Sewing: 15, Finishing: 0, Ready: 0 }, notes: '',
      items: [{ item_id: 5, product_id: 3, quantity: 75, unit_price: 340, subtotal: 25500, sizes: [{ size_label: 'M', quantity: 35 }, { size_label: 'L', quantity: 25 }, { size_label: 'XL', quantity: 15 }] }] },
    { order_id: 1041, customer_id: 2, created_by: 2, order_channel: 'Facebook', payment_terms: 'Cash', po_number: '', order_date: daysFromNow(-12), due_date: daysFromNow(5), status: 'In Progress', dept: { Cutting: 0, Printing: 0, Sewing: 0, Finishing: 30, Ready: 10 }, notes: '',
      items: [{ item_id: 6, product_id: 2, quantity: 40, unit_price: 580, subtotal: 23200, sizes: [] }] },
    { order_id: 1042, customer_id: 1, created_by: 2, order_channel: 'Walk-in', payment_terms: 'Cash', po_number: '', order_date: daysFromNow(-13), due_date: daysFromNow(1), status: 'In Progress', dept: { Cutting: 20, Printing: 20, Sewing: 50, Finishing: 20, Ready: 10 }, notes: '',
      items: [{ item_id: 7, product_id: 1, quantity: 120, unit_price: 400, subtotal: 48000, sizes: [{ size_label: 'S', quantity: 30 }, { size_label: 'M', quantity: 50 }, { size_label: 'L', quantity: 40 }] }] },
    { order_id: 1043, customer_id: 1, created_by: 4, order_channel: 'Walk-in', payment_terms: 'Cash', po_number: '', order_date: daysFromNow(-2), due_date: daysFromNow(20), status: 'In Progress', dept: { Cutting: 0, Printing: 0, Sewing: 0, Finishing: 0, Ready: 0 }, notes: 'Submitted online by customer.',
      items: [{ item_id: 8, product_id: 7, quantity: 60, unit_price: 310, subtotal: 18600, sizes: [{ size_label: 'M', quantity: 30 }, { size_label: 'L', quantity: 30 }] }] },
  ],

  payments: [
    { payment_id: 1, order_id: 1036, recorded_by: 2, payment_date: daysFromNow(-9), amount: 10000, method: 'Cash', reference_no: 'OR-0901' },
    { payment_id: 2, order_id: 1037, recorded_by: 2, payment_date: daysFromNow(-14), amount: 7800, method: 'GCash', reference_no: 'GC-55123' },
    { payment_id: 3, order_id: 1038, recorded_by: 2, payment_date: daysFromNow(-15), amount: 1050, method: 'Cash', reference_no: 'OR-0889' },
    { payment_id: 4, order_id: 1040, recorded_by: 2, payment_date: daysFromNow(-8), amount: 2000, method: 'Cash', reference_no: 'OR-0905' },
    { payment_id: 5, order_id: 1041, recorded_by: 2, payment_date: daysFromNow(-12), amount: 23200, method: 'Bank Transfer', reference_no: 'BT-77881' },
    { payment_id: 6, order_id: 1042, recorded_by: 2, payment_date: daysFromNow(-13), amount: 21000, method: 'Cash', reference_no: 'OR-0870' },
    { payment_id: 7, order_id: 1043, recorded_by: 4, payment_date: daysFromNow(-2), amount: 5000, method: 'GCash', reference_no: 'GC-60021' },
  ],

  // Design table (layout versions + approval workflow, feature 4)
  designs: [
    { design_id: 1, order_id: 1042, uploaded_by: 2, file_name: 'school-uniform-layout-v1.png', version_no: 1, approval_status: 'Approved', approved_date: daysFromNow(-10) },
    { design_id: 2, order_id: 1041, uploaded_by: 2, file_name: 'jersey-layout-v1.png', version_no: 1, approval_status: 'Approved', approved_date: daysFromNow(-9) },
    { design_id: 3, order_id: 1040, uploaded_by: 2, file_name: 'polo-layout-v1.png', version_no: 1, approval_status: 'Approved', approved_date: daysFromNow(-6) },
    { design_id: 5, order_id: 1036, uploaded_by: 2, file_name: 'pe-uniform-layout-v1.png', version_no: 1, approval_status: 'Approved', approved_date: daysFromNow(-8) },
    { design_id: 4, order_id: 1043, uploaded_by: 2, file_name: 'pe-uniform-layout-v1.png', version_no: 1, approval_status: 'Pending', approved_date: null },
  ],

  materials: [
    { material_id: 1, material_name: 'Cotton Fabric (white)', unit: 'yds', qty_on_hand: 180, reorder_level: 100 },
    { material_id: 2, material_name: 'Polyester Fabric (blue)', unit: 'yds', qty_on_hand: 40, reorder_level: 80 },
    { material_id: 3, material_name: 'Sewing Thread (white)', unit: 'spools', qty_on_hand: 500, reorder_level: 200 },
    { material_id: 4, material_name: 'Shirt Buttons (white)', unit: 'pcs', qty_on_hand: 120, reorder_level: 200 },
    { material_id: 5, material_name: 'Zippers (navy)', unit: 'pcs', qty_on_hand: 30, reorder_level: 60 },
    { material_id: 6, material_name: 'Fusible Interfacing', unit: 'yds', qty_on_hand: 80, reorder_level: 40 },
    { material_id: 7, material_name: 'Sublimation Paper', unit: 'sheets', qty_on_hand: 300, reorder_level: 100 },
  ],

  stockIns: [
    { stock_in_id: 1, material_id: 1, qty_added: 100, date_received: daysFromNow(-20), supplier: 'Tagum Textile' },
    { stock_in_id: 2, material_id: 7, qty_added: 200, date_received: daysFromNow(-18), supplier: 'PrintPro Supplies' },
  ],

  // In-app notifications for customers (feature 3)
  notifications: [],

  materialUsage: [
    { usage_id: 1, order_id: 1042, material_id: 1, qty_used: 150, usage_date: daysFromNow(-6) },
  ],
};

let counters = {
  user: 100, customer: 100, order: 1043, item: 100, payment: 100, design: 100,
  material: 100, stockIn: 100, usage: 100,
};
export function nextId(key) {
  counters[key] += 1;
  return counters[key];
}

// Pretend network delay so loading states are visible
export function delay(value, ms = 150) {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));
}

export function fail(message, ms = 150) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms));
}
