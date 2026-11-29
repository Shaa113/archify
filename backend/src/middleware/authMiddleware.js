/**
 * authMiddleware.js
 *
 * A basic JWT validation middleware to protect our routes.
 * It expects a Bearer token in the Authorization header.
 *
 * WHY this matters:
 * - We import JWT_SECRET from env.js, which validates it at startup.
 * - This means the app refuses to start if the secret is missing or too short.
 * - Never use a hardcoded fallback secret — that would make every token forgeable.
 */

import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'error',
      message: 'Unauthorized: Missing or invalid Authorization header'
    });
  }

  const token = authHeader.split(' ')[1];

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
