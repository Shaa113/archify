import express from 'express';
import { listSimulationRuns, runSimulation } from '../controllers/simulationController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(requireAuth);
router.get('/', listSimulationRuns);
router.post('/', runSimulation);

export { router as simulationRoutes };