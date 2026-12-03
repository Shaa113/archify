import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkRedisHealth } from './config/redis.js';
import { requestLogger } from './middleware/requestLogger.js';
import { authGate } from './middleware/authGate.js';
import { aiRateLimiter, authRateLimiter, simulationRateLimiter } from './middleware/rateLimiters.js';
import { forwardRequest } from './proxy/forwardRequest.js';
import { revokeAllBeforeNow, revokeToken } from './services/revocationService.js';

const app = express();

app.set('trust proxy', env.TRUST_PROXY_HOPS);
app.use(helmet());
app.use(requestLogger);
app.use(cors({
  origin: env.FRONTEND_URL,
  credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

async function checkServiceReady(name, baseUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${baseUrl}/ready`, { signal: controller.signal });
    return { name, ok: res.ok, status: res.status };
  } catch {
    return { name, ok: false, status: 503 };
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/ip-check', (req, res) => {
  res.status(200).json({
    ip: req.ip,
    ips: req.ips,
    xff: req.headers['x-forwarded-for'] || null
  });
});

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'success',
    service: 'api-gateway',
    timestamp: new Date().toISOString()
  });
});

app.get('/ready', async (_req, res) => {
  const [checks, redisHealth] = await Promise.all([
    Promise.all([
      checkServiceReady('identity-service', env.IDENTITY_SERVICE_URL),
      checkServiceReady('architecture-service', env.ARCHITECTURE_SERVICE_URL),
      checkServiceReady('simulation-service', env.SIMULATION_SERVICE_URL)
    ]),
    checkRedisHealth()
  ]);
  const allOk = checks.every((c) => c.ok);
  const degraded = !redisHealth.ok;
  return res.status(allOk ? 200 : 503).json({
    status: allOk ? 'success' : 'error',
    service: 'api-gateway',
    degraded,
    redis: redisHealth,
    services: checks,
    timestamp: new Date().toISOString()
  });
});

// Rate-limited entry points
app.post('/api/auth/register', authRateLimiter);
app.post('/api/auth/login', authRateLimiter);

// Authenticate & strip/inject X-User-Id for all /api routes
app.use('/api', authGate);

// Per-user rate limiters (run after authGate sets req.verifiedUserId)
app.post('/api/ai/requirements', aiRateLimiter, (req, res) =>
  forwardRequest(req, res, env.ARCHITECTURE_SERVICE_URL, {
    timeoutMs: env.GATEWAY_AI_TIMEOUT_MS,
    timeoutMessage: `AI generation exceeded ${env.GATEWAY_AI_TIMEOUT_MS}ms. Please shorten the prompt or try again.`
  })
);
app.post('/api/simulations', simulationRateLimiter, (req, res) =>
  forwardRequest(req, res, env.SIMULATION_SERVICE_URL)
);

// Session revocation hooks on logout, password change, and account deletion
app.post('/api/auth/logout', (req, res) =>
  forwardRequest(req, res, env.IDENTITY_SERVICE_URL, {
    onSuccess: () => revokeToken(req.cookies?.archify_session)
  })
);
app.patch('/api/auth/password', (req, res) =>
  forwardRequest(req, res, env.IDENTITY_SERVICE_URL, {
    onSuccess: () => revokeAllBeforeNow(req.verifiedUserId, req.sessionToken)
  })
);
app.delete('/api/auth/account', (req, res) =>
  forwardRequest(req, res, env.IDENTITY_SERVICE_URL, {
    onSuccess: () => revokeAllBeforeNow(req.verifiedUserId, req.sessionToken)
  })
);

// Service routing
app.use('/api/auth', (req, res) => forwardRequest(req, res, env.IDENTITY_SERVICE_URL));
app.use('/api/simulations', (req, res) => forwardRequest(req, res, env.SIMULATION_SERVICE_URL));
app.use('/api', (req, res) => forwardRequest(req, res, env.ARCHITECTURE_SERVICE_URL));

app.use((_req, res) => {
  res.status(404).json({
    status: 'error',
    code: 'NOT_FOUND',
    message: 'Route not found.'
  });
});

export { app };
