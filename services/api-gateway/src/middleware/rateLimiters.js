import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    status: 'error',
    code: 'AUTH_RATE_LIMITED',
    message: 'Too many authentication attempts. Try again in 15 minutes.'
  }
});

export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  keyGenerator: (req) => req.verifiedUserId || ipKeyGenerator(req.ip),
  message: {
    status: 'error',
    code: 'AI_RATE_LIMITED',
    message: 'Too many AI blueprint requests. Please wait a few minutes before trying again.'
  }
});

export const simulationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  keyGenerator: (req) => req.verifiedUserId || ipKeyGenerator(req.ip),
  message: {
    status: 'error',
    code: 'SIMULATION_RATE_LIMITED',
    message: 'Too many simulation runs. Please wait a few minutes before trying again.'
  }
});
