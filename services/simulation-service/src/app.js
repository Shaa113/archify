import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { requireInternalKey } from './middleware/internalAuth.js';
import { simulationRoutes } from './routes/simulationRoutes.js';
import { internalRoutes } from './routes/internalRoutes.js';

const app = express();

app.use(helmet());
app.use(requestLogger);
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'success',
    service: 'simulation-service',
    timestamp: new Date().toISOString()
  });
});

async function checkDownstream(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const r = await fetch(`${url}/health`, { signal: controller.signal });
    return { ok: r.ok, status: r.status };
  } catch {
    return { ok: false, status: 503 };
  } finally {
    clearTimeout(timer);
  }
}

app.get('/ready', async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      return res.status(503).json({ status: 'error', code: 'DB_NOT_READY', message: 'Database is not ready.' });
    }
    await mongoose.connection.db.admin().ping();
    const archHealth = await checkDownstream(env.ARCHITECTURE_SERVICE_URL);
    return res.status(200).json({
      status: 'success',
      service: 'simulation-service',
      database: 'connected',
      downstream: { 'architecture-service': archHealth }
    });
  } catch {
    return res.status(503).json({ status: 'error', code: 'DB_NOT_READY', message: 'Database ping failed.' });
  }
});

app.use('/api', requireInternalKey);
app.use('/internal', requireInternalKey);

app.use('/api/simulations', simulationRoutes);
app.use('/internal', internalRoutes);

app.use((_req, res) => {
  res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Route not found.' });
});

app.use((err, req, res, _next) => {
  if (env.NODE_ENV !== 'test') {
    console.error(JSON.stringify({ level: 'error', service: 'simulation-service', requestId: req.id, message: err?.message }));
  }
  const statusCode = err?.statusCode || 500;
  const code = err?.code || 'INTERNAL_ERROR';
  res.status(statusCode).json({
    status: 'error',
    code,
    message: env.NODE_ENV === 'production' && statusCode === 500 ? 'Internal server error.' : (err?.message || 'Internal server error.')
  });
});

export { app };
