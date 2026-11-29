import express from 'express';
import {
  createArchitecture,
  deleteArchitecture,
  getArchitecture,
  listArchitectures,
  updateArchitecture,
  validateArchitectureById
} from './architectureController.js';
import {
  getAnalysisHistory,
  getLatestAnalysis,
  runAnalysis
} from './analysisController.js';
import { requireAuth } from '../../middleware/internalAuth.js';

const router = express.Router();

router.use(requireAuth);
router.get('/', listArchitectures);
router.post('/', createArchitecture);
router.get('/:id', getArchitecture);
router.patch('/:id', updateArchitecture);
router.delete('/:id', deleteArchitecture);
router.post('/:id/validate', validateArchitectureById);
router.post('/:id/analyze', runAnalysis);
router.get('/:id/analysis', getLatestAnalysis);
router.get('/:id/analysis/history', getAnalysisHistory);

export { router as architectureRoutes };
