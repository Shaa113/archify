import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../../config/env.js';

export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  keyGenerator: (req) => req.user?.userId || ipKeyGenerator(req.ip),
  message: {
    status: 'error',
    code: 'AI_RATE_LIMITED',
    message: 'Too many AI blueprint requests. Please wait a few minutes before trying again.'
  }
});
