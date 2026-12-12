/**
 * server.js — Farm Procurement System Backend
 * Entry point for the Express.js API server backed by MongoDB Atlas.
 *
 * Author : Abishek Shrestha (2548408)
 * Project: Farm Procurement & Multi-Farmer Order Matching System
 */

const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { connectDB, getDbStatus } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Health Check Routes ──────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    message: 'Farm Procurement System API is running',
    status: 'OK',
    version: '1.0.0',
    database: getDbStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health', (req, res) => {
  const database = getDbStatus();
  res.status(database.connected ? 200 : 503).json({
    status: database.connected ? 'OK' : 'DEGRADED',
    database,
    timestamp: new Date().toISOString(),
  });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

// ─── Error Handler ────────────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('[API Error]', err);
  res.status(err.status || 500).json({
    message: err.message || 'An unexpected server error occurred.',
  });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
async function startServer() {
  await connectDB();
  app.listen(PORT, () => {
    console.log('─────────────────────────────────────────────');
    console.log('  Farm Procurement API — Server Started');
    console.log(`  URL  : http://localhost:${PORT}`);
    console.log(`  Mode : ${process.env.NODE_ENV || 'development'}`);
    console.log(`  DB   : ${getDbStatus().state}`);
    console.log('─────────────────────────────────────────────');
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
