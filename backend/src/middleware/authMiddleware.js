/**
 * authMiddleware.js
 *
 * A basic JWT validation middleware to protect our routes.
 * It reads the HttpOnly session cookie set by the authentication endpoints.
 *
 * WHY this matters:
 * - We import JWT_SECRET from env.js, which validates it at startup.
 * - This means the app refuses to start if the secret is missing or too short.
 * - Never use a hardcoded fallback secret — that would make every token forgeable.
 */

import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const requireAuth = (req, res, next) => {
  const token = req.cookies?.archify_session;
  if (!token) {
    return res.status(401).json({
      status: 'error',
      message: 'Unauthorized: Session is missing.'
    });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    // Assign the decoded payload to req.user so controllers can access it.
    // The token payload typically contains at least { userId }.
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      status: 'error',
      message: 'Unauthorized: Invalid or expired token'
    });
  }
};
