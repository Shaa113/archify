import express from 'express';
import { generateRequirements, getBlueprintById, listBlueprints } from './aiController.js';
import { requireAuth } from '../../middleware/internalAuth.js';

const router = express.Router();

router.use(requireAuth);
router.post('/requirements', generateRequirements);
router.get('/blueprints', listBlueprints);
router.get('/blueprints/:id', getBlueprintById);

export { router as aiRoutes };
