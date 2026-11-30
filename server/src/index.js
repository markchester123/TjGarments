import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { pool } from './db.js';
import { authenticate } from './middleware/auth.js';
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

if (!config.jwtSecret || config.jwtSecret.startsWith('change-me')) {
  console.error('\n  JWT_SECRET is not set. Open server/.env and set JWT_SECRET to a long random string.\n');
  process.exit(1);
}

const express = require("express");
const cors = require("cors");
const app = express();

app.use(cors({ origin: "https://https://tjgarmentssystem.vercel.app/" }));
app.use(express.json());

if (process.env.NODE_ENV !== "production") {
  app.listen(5000, () => console.log("Running on 5000"));
}

module.exports = app;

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

app.use(notFound);
app.use(errorHandler);

// Make sure the database is reachable before accepting requests, with a hint if it is not.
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
