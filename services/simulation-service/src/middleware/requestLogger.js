import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function requestLogger(req, res, next) {
  const requestId = String(req.headers['x-request-id'] || crypto.randomUUID());
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    if (env.NODE_ENV === 'test') return;
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    console.log(JSON.stringify({
      level: res.statusCode >= 500 ? 'error' : 'info',
      service: 'simulation-service',
      requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100
    }));
  });

  next();
}
