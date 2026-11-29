import rateLimit from 'express-rate-limit';
import { env } from '../../config/env.js';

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
