import express from 'express';
import {
  createArchitecture,
  deleteArchitecture,
  getArchitecture,
  listArchitectures,
  updateArchitecture
} from '../controllers/architectureController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(requireAuth);
router.get('/', listArchitectures);
router.post('/', createArchitecture);
router.get('/:id', getArchitecture);
router.patch('/:id', updateArchitecture);
router.delete('/:id', deleteArchitecture);

export { router as architectureRoutes };