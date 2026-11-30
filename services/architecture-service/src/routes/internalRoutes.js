import express from 'express';
import { getArchitecture } from '../modules/architecture/architectureController.js';
import { deleteUserArchitecturesAndAnalyses } from '../modules/architecture/architectureService.js';
import { deleteUserBlueprints } from '../modules/ai/aiService.js';
import { deleteUserSimulations } from '../modules/simulation/simulationService.js';
import { invalidateDashboardCache } from '../modules/dashboard/dashboardCache.js';
import { requireAuth } from '../middleware/internalAuth.js';

const router = express.Router();

router.get('/architectures/:id', requireAuth, getArchitecture);

router.delete('/users/:userId/data', async (req, res) => {
  const { userId } = req.params;
  await Promise.all([
    deleteUserArchitecturesAndAnalyses(userId),
    deleteUserBlueprints(userId),
    deleteUserSimulations(userId, req.id),
    invalidateDashboardCache(userId)
  ]);
  return res.json({ status: 'success', message: 'User architecture and simulation data deleted.' });
});

export { router as internalRoutes };
