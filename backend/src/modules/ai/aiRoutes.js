import express from 'express';
import { generateRequirements, getBlueprintById, listBlueprints } from './aiController.js';
import { requireAuth } from '../identity/authMiddleware.js';
import { aiRateLimiter } from './aiRateLimiter.js';

const router = express.Router();

router.use(requireAuth);
router.post('/requirements', aiRateLimiter, generateRequirements);
router.get('/blueprints', listBlueprints);
router.get('/blueprints/:id', getBlueprintById);

export { router as aiRoutes };
