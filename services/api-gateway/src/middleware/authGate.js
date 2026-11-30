import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { isTokenRevoked } from '../services/revocationService.js';

const PUBLIC_PATHS = new Set([
  '/api/auth/register',
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/session',
  '/api/meta/routes'
]);

function clearSessionCookie(res) {
  res.clearCookie('archify_session', { path: '/' });
}

export function createAuthGate({ revocationChecker = isTokenRevoked } = {}) {
  return async function authGate(req, res, next) {
    // Always strip any client-supplied X-User-Id to prevent identity spoofing.
    delete req.headers['x-user-id'];
    req.verifiedUserId = null;
    req.sessionToken = null;

    const fullPath = req.originalUrl.split('?')[0];

    // Special handling for /api/auth/session: if a cookie is present but revoked/missing jti,
    // immediately report authenticated: false and clear the cookie.
    if (fullPath === '/api/auth/session') {
      const cookieToken = req.cookies?.archify_session;
      if (!cookieToken) {
        return next();
      }
      try {
        const decoded = jwt.verify(cookieToken, env.JWT_SECRET);
        if (!decoded?.userId) {
          clearSessionCookie(res);
          return res.status(200).json({ status: 'success', authenticated: false });
        }
        const status = await revocationChecker(decoded);
        if (status.revoked) {
          clearSessionCookie(res);
          return res.status(200).json({ status: 'success', authenticated: false });
        }
        return next();
      } catch {
        clearSessionCookie(res);
        return res.status(200).json({ status: 'success', authenticated: false });
      }
    }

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
      if (!decoded?.userId || !decoded?.jti) {
        clearSessionCookie(res);
        return res.status(401).json({
          status: 'error',
          code: 'UNAUTHORIZED',
          message: 'Unauthorized: Invalid session token.'
        });
      }

      const status = await revocationChecker(decoded);
      if (status.revoked) {
        clearSessionCookie(res);
        return res.status(401).json({
          status: 'error',
          code: 'UNAUTHORIZED',
          message: 'Unauthorized: Session has been revoked.'
        });
      }

      req.verifiedUserId = String(decoded.userId);
      req.sessionToken = token;
      return next();
    } catch {
      return res.status(401).json({
        status: 'error',
        code: 'UNAUTHORIZED',
        message: 'Unauthorized: Invalid or expired session.'
      });
    }
  };
}

export const authGate = createAuthGate();
