import express from 'express';
import {
  changePassword,
  deleteAccount,
  getProfile,
  getPreferences,
  getSession,
  logout,
  login,
  register,
  updatePreferences,
  updateProfile
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/authRateLimiter.js';

const router = express.Router();

router.post('/register', authRateLimiter, register);
router.post('/login', authRateLimiter, login);
router.post('/logout', logout);
router.get('/session', getSession);
router.get('/me', requireAuth, getProfile);
router.patch('/me', requireAuth, updateProfile);
router.get('/preferences', requireAuth, getPreferences);
router.patch('/preferences', requireAuth, updatePreferences);
router.patch('/password', requireAuth, changePassword);
router.delete('/account', requireAuth, deleteAccount);

export { router as authRoutes };
