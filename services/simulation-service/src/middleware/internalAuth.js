import crypto from 'node:crypto';
import { env } from '../config/env.js';

function keysMatch(providedKey, expectedKey) {
  if (typeof providedKey !== 'string' || typeof expectedKey !== 'string') {
    return false;
  }
  const a = Buffer.from(providedKey);
  const b = Buffer.from(expectedKey);
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function requireInternalKey(req, res, next) {
  const key = req.headers['x-internal-key'];
  if (!keysMatch(key, env.INTERNAL_API_KEY)) {
    return res.status(403).json({
      status: 'error',
      code: 'FORBIDDEN_INTERNAL',
      message: 'Direct access without a valid internal gateway key is forbidden.'
    });
  }
  next();
}

export function requireAuth(req, res, next) {
  const userId = req.headers['x-user-id'];
  if (typeof userId !== 'string' || !userId.trim()) {
    return res.status(401).json({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: 'Unauthorized: Missing verified user identity.'
    });
  }
  req.user = { userId: userId.trim() };
  next();
}
