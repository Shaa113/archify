import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { checkRedisHealth } from './config/redis.js';
import { requestLogger } from './middleware/requestLogger.js';
import { requireAuth, requireInternalKey } from './middleware/internalAuth.js';
import { API_ROUTE_CATALOG, SERVICE_TOPOLOGY } from './config/routeCatalog.js';
import { architectureRoutes } from './modules/architecture/architectureRoutes.js';
import { analysisRoutes } from './modules/architecture/analysisRoutes.js';
import { aiRoutes } from './modules/ai/aiRoutes.js';
import { getDashboardSummary } from './modules/dashboard/dashboardController.js';
import { internalRoutes } from './routes/internalRoutes.js';

const app = express();

app.use(helmet());
app.use(requestLogger);
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'success',
    service: 'architecture-service',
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
    const [simHealth, redisHealth] = await Promise.all([
      checkDownstream(env.SIMULATION_SERVICE_URL),
      checkRedisHealth()
    ]);
    return res.status(200).json({
      status: 'success',
      service: 'architecture-service',
      database: 'connected',
      degraded: !redisHealth.ok,
      redis: redisHealth,
      downstream: { 'simulation-service': simHealth }
    });
  } catch {
    return res.status(503).json({ status: 'error', code: 'DB_NOT_READY', message: 'Database ping failed.' });
  }
});

app.use('/api', requireInternalKey);
app.use('/internal', requireInternalKey);

app.get('/api/meta/routes', (_req, res) => {
  res.json({
    status: 'success',
    service: 'api-gateway',
    services: SERVICE_TOPOLOGY,
    routes: API_ROUTE_CATALOG
  });
});

app.use('/internal', internalRoutes);
app.use('/api/architectures', architectureRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/ai', aiRoutes);
app.get('/api/dashboard/summary', requireAuth, getDashboardSummary);

app.use((_req, res) => {
  res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Route not found.' });
});

app.use((err, req, res, _next) => {
  if (env.NODE_ENV !== 'test') {
    console.error(JSON.stringify({ level: 'error', service: 'architecture-service', requestId: req.id, message: err?.message }));
  }
  const statusCode = err?.statusCode || (err?.type === 'entity.parse.failed' ? 400 : 500);
  const code = err?.code || (statusCode === 400 ? 'INVALID_JSON' : 'INTERNAL_ERROR');
  res.status(statusCode).json({
    status: 'error',
    code,
    message: env.NODE_ENV === 'production' && statusCode === 500 ? 'An internal server error occurred.' : (err?.message || 'An internal server error occurred.')
  });
});

export { app };
