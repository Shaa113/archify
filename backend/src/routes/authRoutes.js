import express from 'express';
import {
  changePassword,
  deleteAccount,
  getProfile,
  login,
  register,
  updateProfile
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', requireAuth, getProfile);
router.patch('/me', requireAuth, updateProfile);
router.patch('/password', requireAuth, changePassword);
router.delete('/account', requireAuth, deleteAccount);

export { router as authRoutes };
