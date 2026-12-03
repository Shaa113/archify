import express from 'express';
import {
  applyFindingChange,
  getAnalysisById,
  previewFindingChange,
  updateAnalysisReview
} from './analysisController.js';
import { requireAuth } from '../../middleware/internalAuth.js';

const router = express.Router();

router.use(requireAuth);
router.get('/:id', getAnalysisById);
router.patch('/:id/reviews', updateAnalysisReview);
router.post('/:analysisId/findings/:findingId/preview', previewFindingChange);
router.post('/:analysisId/findings/:findingId/apply', applyFindingChange);

export { router as analysisRoutes };
