import http, { USE_MOCK } from './axios';
import { db, delay } from './mockData';
import { enrichOrder } from './mockHelpers';
import { dueState } from '../utils/dateHelpers';
import { DEPARTMENTS } from '../utils/constants';
import { NOT_STARTED } from '../utils/production';

// GET /api/reports/dashboard
export async function getDashboard() {
  if (USE_MOCK) {
    const all = db.orders.map(enrichOrder);
    const active = all.filter((o) => !['Cancelled', 'Released'].includes(o.status));
    const live = all.filter((o) => o.status !== 'Cancelled');

    // pieces per production department (+ pieces that have not started)
    const deptPieces = { [NOT_STARTED]: 0 };
    DEPARTMENTS.forEach((d) => (deptPieces[d] = 0));
    active.forEach((o) => {
      deptPieces[NOT_STARTED] += o.not_started;
      DEPARTMENTS.forEach((d) => (deptPieces[d] += o.dept[d]));
    });

    return delay({
      totalActive: active.length,
      inProduction: active.filter((o) => o.in_production_qty > 0).length,
      collected: live.reduce((s, o) => s + o.paid, 0),
      outstanding: live.reduce((s, o) => s + o.balance, 0),
      deptPieces,
      recentOrders: [...all].sort((a, b) => b.order_id - a.order_id).slice(0, 6),
      overdue: active.filter((o) => dueState(o) === 'overdue'),
      dueSoon: active.filter((o) => dueState(o) === 'soon'),
      lowStock: db.materials.filter((m) => m.qty_on_hand <= m.reorder_level),
    });
  }
  return http.get('/reports/dashboard').then((r) => r.data);
}

// GET /api/reports/sales
export async function getSalesReport() {
  if (USE_MOCK) {
    const live = db.orders.filter((o) => o.status !== 'Cancelled').map(enrichOrder);
    const totalSales = live.reduce((s, o) => s + o.total_amount, 0);
    const collected = live.reduce((s, o) => s + o.paid, 0);
    const counts = { Paid: 0, Partial: 0, Unpaid: 0 };
    live.forEach((o) => (counts[o.payment_status] += 1));

    const byProduct = {};
    live.forEach((o) =>
      o.items.forEach((it) => {
        byProduct[it.product_name] = byProduct[it.product_name] || { product: it.product_name, pieces: 0, sales: 0 };
        byProduct[it.product_name].pieces += it.quantity;
        byProduct[it.product_name].sales += it.subtotal;
      })
    );

    return delay({
      totalSales,
      collected,
      outstanding: totalSales - collected,
      collectionRate: totalSales ? Math.round((collected / totalSales) * 100) : 0,
      piecesOrdered: live.reduce((s, o) => s + o.total_qty, 0),
      orderCount: live.length,
      paymentStatus: counts,
      byProduct: Object.values(byProduct).sort((a, b) => b.sales - a.sales),
      orders: live,
    });
  }
  return http.get('/reports/sales').then((r) => r.data);
}
