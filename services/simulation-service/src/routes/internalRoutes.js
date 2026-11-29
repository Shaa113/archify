import express from 'express';
import {
  deleteByArchitectureInternal,
  deleteByUserInternal,
  getLatestSimulationInternal,
  getSimulationSummaryInternal
} from '../controllers/simulationController.js';

const router = express.Router();
router.get('/simulations/latest', getLatestSimulationInternal);
router.get('/simulations/summary', getSimulationSummaryInternal);
router.delete('/simulations/by-architecture/:architectureId', deleteByArchitectureInternal);
router.delete('/simulations/by-user/:userId', deleteByUserInternal);

export { router as internalRoutes };
