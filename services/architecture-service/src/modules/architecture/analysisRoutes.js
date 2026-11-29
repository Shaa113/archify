import express from 'express';
import { getAnalysisById, updateAnalysisReview } from './analysisController.js';
import { requireAuth } from '../../middleware/internalAuth.js';

const router = express.Router();

router.use(requireAuth);
router.get('/:id', getAnalysisById);
router.patch('/:id/reviews', updateAnalysisReview);

export { router as analysisRoutes };
