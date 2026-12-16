import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { pool, withTransaction } from './db.js';
import { authenticate, requireRole } from './middleware/auth.js';
import { errorHandler, notFound } from './utils/http.js';
import { UPLOAD_ROOT, VIEWABLE } from './utils/files.js';

import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import customerRoutes from './routes/customers.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payments.js';
import designRoutes from './routes/designs.js';
import productionRoutes from './routes/production.js';
import inventoryRoutes from './routes/inventory.js';
import reportRoutes from './routes/reports.js';
import userRoutes from './routes/users.js';
import notificationRoutes from './routes/notifications.js';

if (!process.env.VERCEL && (!config.jwtSecret || config.jwtSecret.startsWith('change-me'))) {
  console.error('\n  JWT_SECRET is not set. Open server/.env and set JWT_SECRET to a long random string.\n');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: config.clientOrigins }));
app.use(express.json({ limit: '1mb' }));

// Uploaded layouts / reference files. Pictures and PDFs open in the browser; anything else downloads.
app.use(
  '/uploads',
  express.static(UPLOAD_ROOT, {
    index: false,
    dotfiles: 'deny',
    setHeaders(res, filePath) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (!VIEWABLE.test(filePath)) res.setHeader('Content-Disposition', 'attachment');
    },
  })
);

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'connected' });
  } catch {
    res.status(503).json({ ok: false, database: 'not reachable' });
  }
});

app.use('/api/auth', authRoutes); // login + register are the only routes that need no token
app.use('/api/products', authenticate, productRoutes);
app.use('/api/customers', authenticate, customerRoutes);
app.use('/api/orders', authenticate, orderRoutes);
app.use('/api/payments', authenticate, paymentRoutes);
app.use('/api/designs', authenticate, designRoutes);
app.use('/api/production', authenticate, productionRoutes);
app.use('/api/inventory', authenticate, inventoryRoutes);
app.use('/api/reports', authenticate, reportRoutes);
app.use('/api/users', authenticate, userRoutes);
app.use('/api/notifications', authenticate, notificationRoutes);

app.post('/api/maintenance/reset-orders', async (req, res) => {
  if (!process.env.RESET_ORDERS_SECRET || req.headers['x-reset-secret'] !== process.env.RESET_ORDERS_SECRET) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const tables = ['item_size', 'notification', 'payment', 'production_transfer', 'material_usage', 'order_dept_qty', 'design', 'order_item', 'customer_order'];
  const conn = await pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of tables) {
      if (table === 'customer_order') continue;
      const [exists] = await conn.query(
        'SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?',
        [table]
      );
      if (Number(exists[0].count) > 0) await conn.query(`TRUNCATE TABLE \`${table}\``);
    }
    await conn.query('TRUNCATE TABLE customer_order');
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    const [[count]] = await conn.query('SELECT COUNT(*) AS count FROM customer_order');
    const [[state]] = await conn.query("SELECT AUTO_INCREMENT AS next_id FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'customer_order'");
    return res.json({ ok: true, order_count: Number(count.count), next_id: Number(state?.next_id || 1) });
  } catch (err) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    return res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

app.post('/api/maintenance/reset-users', authenticate, async (req, res) => {
  if (!req.user?.admin) return res.status(403).json({ error: 'Forbidden' });

  const conn = await pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query(`DELETE FROM user WHERE email NOT LIKE 'sample%';`);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    return res.json({ ok: true });
  } catch (err) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    return res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

app.post('/api/maintenance/cleanup-visible-data', authenticate, requireRole('admin'), async (req, res) => {
  const visibleUsernames = ['koy', 'bai', 'yukihiro', 'benhard', 'bajek', 'jiro'];
  try {
    const result = await withTransaction(async (conn) => {
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');
      for (const table of ['item_size', 'order_dept_qty', 'production_task', 'production_transfer', 'material_usage', 'payment', 'design', 'notification', 'order_item', 'customer_order']) {
        const [exists] = await conn.query(
          'SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?',
          [table]
        );
        if (Number(exists[0].count) > 0) await conn.query(`DELETE FROM \`${table}\``);
      }

      const placeholders = visibleUsernames.map(() => '?').join(', ');
      const [removedUsers] = await conn.query(
        `SELECT user_id, username, firstname, lastname FROM users WHERE LOWER(username) IN (${placeholders})`,
        visibleUsernames
      );
      await conn.query(`DELETE FROM users WHERE LOWER(username) IN (${placeholders})`, visibleUsernames);
      const visibleNames = ['sasa sasa', 'jiro boshi', 'john macky azarcon', 'john wacky azarcon', 'koy cabanero', 'bai toto'];
      const namePlaceholders = visibleNames.map(() => 'LOWER(?)').join(', ');
      await conn.query(`DELETE FROM customers WHERE CONCAT(LOWER(name), '') IN (${namePlaceholders})`, visibleNames);
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');

      return { removedUsers, deletedOrders: true, deletedCustomers: true };
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

app.post('/api/maintenance/remove-visible-customer', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await withTransaction(async (conn) => {
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');

      const customerName = 'Ceghijknorsvyz Hoardex';
      const username = 'glnohrdx';

      const [customers] = await conn.query(
        'SELECT customer_id, name FROM customers WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) OR TRIM(contact_no) = ?',
        [customerName, '09813616116']
      );
      const [users] = await conn.query(
        'SELECT user_id, username FROM users WHERE LOWER(TRIM(username)) = LOWER(TRIM(?))',
        [username]
      );

      for (const customer of customers) {
        await conn.query('DELETE FROM item_size WHERE item_id IN (SELECT item_id FROM order_item WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?))', [customer.customer_id]);
        await conn.query('DELETE FROM payment WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM notification WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM design WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM production_transfer WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM order_dept_qty WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM order_item WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM customer_order WHERE customer_id = ?', [customer.customer_id]);
        await conn.query('DELETE FROM users WHERE customer_id = ?', [customer.customer_id]);
        await conn.query('DELETE FROM customers WHERE customer_id = ?', [customer.customer_id]);
      }

      for (const user of users) {
        await conn.query('DELETE FROM users WHERE user_id = ?', [user.user_id]);
      }

      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
      return { customers, users };
    });

    res.json({ ok: true, removedCustomers: result.customers, removedUsers: result.users });
  } catch (err) {
    await pool.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    res.status(500).json({ ok: false, message: err.message });
  }
});

app.post('/api/maintenance/remove-pictured-customer-20261217', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await withTransaction(async (conn) => {
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');
      const [customers] = await conn.query(
        'SELECT customer_id, name FROM customers WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) OR TRIM(contact_no) = ?',
        ['Ceghijknorsvyz Hoardex', '09813616116']
      );
      for (const customer of customers) {
        await conn.query('DELETE FROM item_size WHERE item_id IN (SELECT item_id FROM order_item WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?))', [customer.customer_id]);
        await conn.query('DELETE FROM payment WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM notification WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM design WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM production_transfer WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM order_dept_qty WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM order_item WHERE order_id IN (SELECT order_id FROM customer_order WHERE customer_id = ?)', [customer.customer_id]);
        await conn.query('DELETE FROM customer_order WHERE customer_id = ?', [customer.customer_id]);
        await conn.query('DELETE FROM users WHERE customer_id = ?', [customer.customer_id]);
        await conn.query('DELETE FROM customers WHERE customer_id = ?', [customer.customer_id]);
      }
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
      return customers;
    });
    res.json({ ok: true, removedCustomers: result });
  } catch (err) {
    await pool.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    res.status(500).json({ ok: false, message: err.message });
  }
});

app.post('/api/maintenance/remove-all-orders-now', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const result = await withTransaction(async (conn) => {
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');
      const [orderCustomers] = await conn.query(
        'SELECT DISTINCT customer_id FROM customer_order WHERE customer_id IS NOT NULL'
      );
      for (const table of ['item_size', 'order_dept_qty', 'production_task', 'production_transfer', 'material_usage', 'payment', 'design', 'notification', 'order_item', 'customer_order']) {
        const [exists] = await conn.query(
          'SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?',
          [table]
        );
        if (Number(exists[0].count) > 0) await conn.query(`DELETE FROM \`${table}\``);
      }
      for (const row of orderCustomers) {
        await conn.query('DELETE FROM users WHERE customer_id = ?', [row.customer_id]);
        await conn.query('DELETE FROM customers WHERE customer_id = ?', [row.customer_id]);
      }
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
      return { deletedOrders: true, deletedCustomers: orderCustomers };
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    await pool.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    res.status(500).json({ ok: false, message: err.message });
  }
});

app.use(notFound);
app.use(errorHandler);

// In serverless environments, export the Express app. Locally, start the HTTP listener.
export default app;

if (!process.env.VERCEL) {
  try {
    await pool.query('SELECT 1');
  } catch (err) {
    console.error(`\n  Could not connect to the database "${config.db.database}" on ${config.db.host}:${config.db.port}.`);
    console.error(`  (${err.code || err.message})`);
    console.error('  1) Start MySQL/MariaDB (XAMPP Control Panel -> MySQL -> Start).');
    console.error('  2) Import database/tj_garments.sql (phpMyAdmin -> Import) so the tj_garments database exists.');
    console.error('  3) Check DB_USER / DB_PASSWORD / DB_NAME in server/.env.\n');
    process.exit(1);
  }

  app.listen(config.port, () => {
    console.log(`TJ Garments API running at http://localhost:${config.port}/api  (database: ${config.db.database})`);
  });
}
