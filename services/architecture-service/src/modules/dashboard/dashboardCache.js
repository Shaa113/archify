import { getRedisClient, logRedisFailOpen } from '../../config/redis.js';

export const DASHBOARD_CACHE_TTL_SECONDS = 30;

export function dashboardCacheKey(userId) {
  return `architecture-service:dashboard:${userId}`;
}

export async function getCachedDashboard(userId, redisClient = getRedisClient()) {
  if (!userId) return null;
  if (!redisClient || !redisClient.isReady) {
    if (redisClient) {
      logRedisFailOpen('dashboard:GET', 'Redis client is not ready');
    }
    return null;
  }
  try {
    const raw = await redisClient.get(dashboardCacheKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    logRedisFailOpen('dashboard:GET', err);
    return null;
  }
}

export async function setCachedDashboard(userId, payload, redisClient = getRedisClient()) {
  if (!userId || !payload || payload?.summary?.degraded) return;
  if (!redisClient || !redisClient.isReady) return;
  try {
    await redisClient.set(dashboardCacheKey(userId), JSON.stringify(payload), {
      EX: DASHBOARD_CACHE_TTL_SECONDS
    });
  } catch (err) {
    console.error(`[dashboard-cache][redis] fail-open on SET: ${err?.message || err}`);
  }
}

export async function invalidateDashboardCache(userId, redisClient = getRedisClient()) {
  if (!userId) return;
  if (!redisClient || !redisClient.isReady) return;
  try {
    await redisClient.del(dashboardCacheKey(userId));
  } catch (err) {
    console.error(`[dashboard-cache][redis] fail-open on DEL: ${err?.message || err}`);
  }
}
