import { createClient } from 'redis';
import { env } from './env.js';

let client = null;
let outageLogged = false;

export function logRedisFailOpen(context, err) {
  if (!outageLogged) {
    outageLogged = true;
    console.error(`[architecture-service][redis] fail-open (${context}): ${err?.message || err}`);
  }
}

export function getRedisClient() {
  if (!env.REDIS_URL) return null;
  if (!client) {
    client = createClient({
      url: env.REDIS_URL,
      disableOfflineQueue: true,
      socket: {
        connectTimeout: 2000,
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            return 5000;
          }
          return Math.min(retries * 200, 2000);
        }
      }
    });

    client.on('ready', () => {
      if (outageLogged) {
        outageLogged = false;
        console.log('✅ [architecture-service][redis] recovered: connection ready');
      }
    });

    client.on('error', (err) => {
      logRedisFailOpen('client', err);
    });
  }
  return client;
}

export async function connectRedis() {
  const redis = getRedisClient();
  if (!redis) {
    console.warn('[architecture-service][redis] REDIS_URL not set; dashboard cache disabled.');
    return null;
  }
  if (!redis.isOpen) {
    try {
      await redis.connect();
      console.log('✅ Architecture Service connected to Redis');
    } catch (err) {
      console.error(`[architecture-service][redis] initial connect failed (failing open): ${err?.message || err}`);
    }
  }
  return redis;
}

export async function checkRedisHealth() {
  const redis = getRedisClient();
  if (!redis) {
    return { ok: false, status: 'not_configured', degraded: true };
  }
  if (!redis.isReady) {
    return { ok: false, status: 'disconnected', degraded: true };
  }
  const start = Date.now();
  try {
    const pong = await Promise.race([
      redis.ping(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Redis ping timeout')), 1000))
    ]);
    return {
      ok: pong === 'PONG',
      status: pong === 'PONG' ? 'connected' : 'unexpected_response',
      degraded: pong !== 'PONG',
      latencyMs: Date.now() - start
    };
  } catch (err) {
    return {
      ok: false,
      status: 'unreachable',
      degraded: true,
      error: err?.message || 'Redis ping failed'
    };
  }
}

export async function closeRedis() {
  if (client && client.isOpen) {
    try {
      await client.quit();
    } catch {
      client.disconnect();
    }
  }
}
