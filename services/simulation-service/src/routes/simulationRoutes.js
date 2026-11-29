import express from 'express';
import { listSimulationRuns, runSimulation } from '../controllers/simulationController.js';
import { requireAuth } from '../middleware/internalAuth.js';

const router = express.Router();
router.use(requireAuth);
router.post('/', runSimulation);
router.get('/', listSimulationRuns);

export { router as simulationRoutes };
