import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_MAP = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

let connectionAttempted = false;

function sanitizeErrorMessage(message) {
  if (typeof message !== 'string') return 'Database connection failed.';
  return message.replace(/mongodb(\+srv)?:\/\/\S+/gi, '[REDACTED_URI]');
}

/**
 * Connects to MongoDB Atlas via Mongoose without blocking Express startup
 * and without ever logging credentials or the full connection URI.
 */
export async function connectToDatabase() {
  if (!env.mongodbUri || !env.mongodbUri.trim()) {
    console.info('[DB] MONGODB_URI is not set. Running without database persistence.');
    return false;
  }

  if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
    return true;
  }

  connectionAttempted = true;

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.info('[DB] Connected to MongoDB successfully.');
    return true;
  } catch (error) {
    console.error(`[DB] Connection failed: ${sanitizeErrorMessage(error?.message)}`);
    return false;
  }
}

/**
 * Returns the live Mongoose connection state safely without exposing secrets.
 */
export function getDatabaseStatus() {
  if (!env.mongodbUri || !env.mongodbUri.trim()) {
    return {
      status: 'not_configured',
      configured: false,
    };
  }

  const stateCode = mongoose.connection.readyState;
  const stateLabel = READY_STATE_MAP[stateCode] || 'unknown';

  return {
    status: !connectionAttempted && stateCode === 0 ? 'disconnected' : stateLabel,
    configured: true,
  };
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
