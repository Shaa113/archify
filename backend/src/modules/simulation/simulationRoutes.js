import express from 'express';
import { listSimulationRuns, runSimulation } from './simulationController.js';
import { requireAuth } from '../identity/authMiddleware.js';
import { simulationRateLimiter } from './simulationRateLimiter.js';

const router = express.Router();

router.use(requireAuth);
router.post('/', simulationRateLimiter, runSimulation);
router.get('/', listSimulationRuns);

export { router as simulationRoutes };
