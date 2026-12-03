import rateLimit, { ipKeyGenerator, MemoryStore } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { env } from '../config/env.js';
import { getRedisClient, logRedisFailOpen } from '../config/redis.js';

function createDefaultStore(prefix) {
  const redis = getRedisClient();
  if (!redis || !redis.isReady) {
    return new MemoryStore();
  }
  return new RedisStore({
    prefix,
    sendCommand: async (...args) => {
      const redis = getRedisClient();
      if (!redis || !redis.isReady) {
        const err = new Error('Redis client is not ready');
        logRedisFailOpen(`rate-limit:${prefix}`, err);
        throw err;
      }
      try {
        return await redis.sendCommand(args);
      } catch (err) {
        logRedisFailOpen(`rate-limit:${prefix}`, err);
        throw err;
      }
    }
  });
}

export function createRateLimiters({
  storeFactory = createDefaultStore,
  skip = () => env.NODE_ENV === 'test'
} = {}) {
  const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    passOnStoreError: true,
    skip,
    store: storeFactory('rl:auth:'),
    message: {
      status: 'error',
      code: 'AUTH_RATE_LIMITED',
      message: 'Too many authentication attempts. Try again in 15 minutes.'
    }
  });

  const aiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    passOnStoreError: true,
    skip,
    store: storeFactory('rl:ai:'),
    keyGenerator: (req) => req.verifiedUserId || ipKeyGenerator(req.ip),
    message: {
      status: 'error',
      code: 'AI_RATE_LIMITED',
      message: 'Too many AI blueprint requests. Please wait a few minutes before trying again.'
    }
  });

  const simulationRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    passOnStoreError: true,
    skip,
    store: storeFactory('rl:sim:'),
    keyGenerator: (req) => req.verifiedUserId || ipKeyGenerator(req.ip),
    message: {
      status: 'error',
      code: 'SIMULATION_RATE_LIMITED',
      message: 'Too many simulation runs. Please wait a few minutes before trying again.'
    }
  });

  return { authRateLimiter, aiRateLimiter, simulationRateLimiter };
}

export const { authRateLimiter, aiRateLimiter, simulationRateLimiter } = createRateLimiters();
