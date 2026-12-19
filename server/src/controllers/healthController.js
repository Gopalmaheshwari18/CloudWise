import { getDatabaseStatus } from '../config/db.js';

/**
 * Returns application health, problem metadata, and live Mongoose connection state
 * without exposing credentials or sensitive configuration.
 */
export function getHealth(req, res) {
  const database = getDatabaseStatus();

  res.status(200).json({
    status: 'ok',
    service: 'cloudwise-backend',
    problem: 2,
    database,
    timestamp: new Date().toISOString(),
  });
}
