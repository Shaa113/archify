import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';

export const requireAuth = (req, res, next) => {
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
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: 'Unauthorized: Invalid or expired session.'
    });
  }
};
