import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const PUBLIC_PATHS = new Set([
  '/api/auth/register',
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/session',
  '/api/meta/routes'
]);

export function authGate(req, res, next) {
  // Always strip any client-supplied X-User-Id to prevent identity spoofing.
  delete req.headers['x-user-id'];
  req.verifiedUserId = null;

  const fullPath = req.originalUrl.split('?')[0];
  if (PUBLIC_PATHS.has(fullPath)) {
    return next();
  }

  const cookieToken = req.cookies?.archify_session;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const token = cookieToken || bearerToken;

  if (!token) {
    return res.status(401).json({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: 'Unauthorized: Please sign in to continue.'
    });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (!decoded?.userId) {
      return res.status(401).json({
        status: 'error',
        code: 'UNAUTHORIZED',
        message: 'Unauthorized: Invalid session token.'
      });
    }
    req.verifiedUserId = String(decoded.userId);
    return next();
  } catch {
    return res.status(401).json({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: 'Unauthorized: Invalid or expired session.'
    });
  }
}
