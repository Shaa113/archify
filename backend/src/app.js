import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { API_ROUTE_CATALOG } from './config/routeCatalog.js';
import { requireAuth } from './modules/identity/authMiddleware.js';
import { authRoutes } from './modules/identity/authRoutes.js';
import { architectureRoutes } from './modules/architecture/architectureRoutes.js';
import { analysisRoutes } from './modules/architecture/analysisRoutes.js';
import { simulationRoutes } from './modules/simulation/simulationRoutes.js';
import { aiRoutes } from './modules/ai/aiRoutes.js';
import { getDashboardSummary } from './modules/dashboard/dashboardController.js';

const app = express();

app.use(helmet());
app.use(requestLogger);
app.use(cors({
  origin: env.FRONTEND_URL,
  credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

// Health and readiness endpoints
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Archify API is running smoothly',
    timestamp: new Date().toISOString()
  });
});

app.get('/ready', async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      return res.status(503).json({
        status: 'error',
        code: 'DB_NOT_READY',
        message: 'Database is not ready.'
      });
    }
    await mongoose.connection.db.admin().ping();
    return res.status(200).json({
      status: 'success',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch {
    return res.status(503).json({
      status: 'error',
      code: 'DB_NOT_READY',
      message: 'Database ping failed.'
    });
  }
});

// Single-source API catalog
app.get('/api/meta/routes', (_req, res) => {
  res.json({ status: 'success', service: 'archify-monolith', routes: API_ROUTE_CATALOG });
});

// Domain module routes
app.use('/api/auth', authRoutes);
app.use('/api/architectures', architectureRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/simulations', simulationRoutes);
app.use('/api/ai', aiRoutes);
app.get('/api/dashboard/summary', requireAuth, getDashboardSummary);

// 404 Not Found handler
app.use((_req, res) => {
  res.status(404).json({
    status: 'error',
    code: 'NOT_FOUND',
    message: 'Route not found.'
  });
});

// Consistent global error handler
app.use((err, req, res, _next) => {
  if (env.NODE_ENV !== 'test') {
    console.error(JSON.stringify({
      level: 'error',
      requestId: req.id,
      message: err?.message || 'Unhandled error'
    }));
  }
  const statusCode = err?.statusCode || (err?.type === 'entity.parse.failed' ? 400 : 500);
  const code = err?.code || (statusCode === 400 ? 'INVALID_JSON' : 'INTERNAL_ERROR');
  const message = env.NODE_ENV === 'production' && statusCode === 500
    ? 'An internal server error occurred.'
    : err?.message || 'An internal server error occurred.';

  res.status(statusCode).json({ status: 'error', code, message });
});

export { app };
