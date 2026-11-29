/**
 * aiRoutes.js
 * 
 * Defines the routing for AI-related endpoints.
 */

import express from 'express';
import { generateRequirements } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// POST /api/ai/requirements
router.post('/requirements', requireAuth, generateRequirements);

export { router as aiRoutes };
