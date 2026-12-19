import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import estimateRoutes from './routes/estimateRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import { createScenarioRouter } from './routes/scenarioRoutes.js';

export function parseAllowedOrigins(rawClientUrl) {
  return String(rawClientUrl || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function createApp({ scenarioDeps, clientOrigins } = {}) {
  const app = express();

  // Respect X-Forwarded-For behind Render/reverse proxies for accurate rate limiting
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Lightweight security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  const allowedOrigins = parseAllowedOrigins(clientOrigins ?? env.clientUrl);

  // Enable CORS for normalized allowed frontend origin(s)
  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin) {
          callback(null, true);
          return;
        }
        const normalized = requestOrigin.trim().replace(/\/+$/, '');
        callback(null, allowedOrigins.includes(normalized));
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    })
  );

  // Parse incoming JSON payloads with an explicit 100kb limit
  app.use(express.json({ limit: '100kb' }));

  // Apply basic rate limiting to API routes
  app.use('/api', apiRateLimiter);

  // Health check endpoints
  app.use('/health', healthRoutes);
  app.use('/api/health', healthRoutes);

  // Workload estimation & recommendations endpoint
  app.use('/api/estimate', estimateRoutes);

  // Saved scenarios CRUD & comparison endpoints
  app.use('/api/scenarios', createScenarioRouter(scenarioDeps));

  // 404 and global error handlers
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
