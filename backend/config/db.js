/**
 * config/db.js — MongoDB Atlas connection helper using Mongoose.
 */

const mongoose = require('mongoose');

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Check whether MONGODB_URI is configured with a real connection string.
 */
function hasValidMongoUri(uri) {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (!trimmed) return false;
  if (trimmed.includes('<username>') || trimmed.includes('<password>') || trimmed.includes('<cluster-url>')) {
    return false;
  }
  return trimmed.startsWith('mongodb://') || trimmed.startsWith('mongodb+srv://');
}

/**
 * Connect to MongoDB Atlas using MONGODB_URI from environment variables.
 * Never hardcodes credentials and returns a status boolean cleanly.
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!hasValidMongoUri(uri)) {
    console.warn('[DB] MONGODB_URI is missing or still uses placeholder values in backend/.env.');
    console.warn('[DB] Database routes will respond with 503 until MONGODB_URI is configured.');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log(`[DB] Connected to MongoDB Atlas (${mongoose.connection.name})`);
    return true;
  } catch (error) {
    console.error(`[DB] MongoDB Atlas connection failed: ${error.message}`);
    return false;
  }
}

function getDbStatus() {
  const state = mongoose.connection.readyState;
  return {
    connected: state === 1,
    state: READY_STATE_LABELS[state] || 'unknown',
    database: state === 1 ? mongoose.connection.name : null,
  };
}

module.exports = {
  connectDB,
  getDbStatus,
  hasValidMongoUri,
};
