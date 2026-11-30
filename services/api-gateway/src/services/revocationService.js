import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getRedisClient } from '../config/redis.js';

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

export async function isTokenRevoked(decoded, redisClient = getRedisClient()) {
  if (!decoded?.jti) {
    return { revoked: true, reason: 'missing_jti' };
  }
  if (!redisClient || !redisClient.isReady) {
    console.error('[revocation][redis] fail-open: Redis unavailable during token revocation check');
    return { revoked: false, failOpen: true };
  }

  try {
    const [revokedJti, invalidBefore] = await redisClient.mGet([
      `revoked:${decoded.jti}`,
      `invalidBefore:${decoded.userId}`
    ]);
    if (revokedJti) {
      return { revoked: true, reason: 'jti_revoked' };
    }
    if (invalidBefore && typeof decoded.iat === 'number' && decoded.iat < Number(invalidBefore)) {
      return { revoked: true, reason: 'invalid_before' };
    }
    return { revoked: false };
  } catch (err) {
    console.error(`[revocation][redis] fail-open on mGet: ${err?.message || err}`);
    return { revoked: false, failOpen: true };
  }
}

export async function revokeToken(token, redisClient = getRedisClient()) {
  if (!token) return;
  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return;
  }
  if (!decoded?.jti || typeof decoded.exp !== 'number') return;

  if (!redisClient || !redisClient.isReady) {
    console.error('[revocation][redis] fail-open: Redis unavailable while storing revoked:{jti}');
    return;
  }

  const remainingTtl = Math.max(1, decoded.exp - Math.floor(Date.now() / 1000));
  try {
    await redisClient.set(`revoked:${decoded.jti}`, '1', { EX: remainingTtl });
  } catch (err) {
    console.error(`[revocation][redis] fail-open storing revoked:{jti}: ${err?.message || err}`);
  }
}

export async function revokeAllBeforeNow(userId, token = null, redisClient = getRedisClient()) {
  if (!userId) return;
  if (token) {
    await revokeToken(token, redisClient);
  }
  if (!redisClient || !redisClient.isReady) {
    console.error('[revocation][redis] fail-open: Redis unavailable while storing invalidBefore:{userId}');
    return;
  }

  const cutoffSeconds = Math.floor(Date.now() / 1000);
  try {
    await redisClient.set(`invalidBefore:${userId}`, String(cutoffSeconds), { EX: SEVEN_DAYS_SECONDS });
  } catch (err) {
    console.error(`[revocation][redis] fail-open storing invalidBefore:{userId}: ${err?.message || err}`);
  }
}
