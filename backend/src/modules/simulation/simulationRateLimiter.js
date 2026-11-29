import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../../config/env.js';

export const simulationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  keyGenerator: (req) => req.user?.userId || ipKeyGenerator(req.ip),
  message: {
    status: 'error',
    code: 'SIMULATION_RATE_LIMITED',
    message: 'Too many simulation runs. Please wait a few minutes before trying again.'
  }
});
