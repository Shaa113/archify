import { getArchitectureSummaryForUser } from '../architecture/architectureService.js';
import { getSimulationSummaryForUser } from '../simulation/simulationService.js';
import { countBlueprintsForUser } from '../ai/aiService.js';
import { getCachedDashboard, setCachedDashboard } from './dashboardCache.js';

export function createDashboardHandler({
  cache = { get: getCachedDashboard, set: setCachedDashboard },
  fetchArchSummary = getArchitectureSummaryForUser,
  fetchSimSummary = getSimulationSummaryForUser,
  fetchBlueprintCount = countBlueprintsForUser
} = {}) {
  return async function getDashboardSummary(req, res) {
    const userId = req.user.userId;

    const cached = await cache.get(userId);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    const [archSummary, simSummary, blueprintCount] = await Promise.all([
      fetchArchSummary(userId),
      fetchSimSummary(userId, req.id),
      fetchBlueprintCount(userId)
    ]);

    const recentActivity = [
      ...simSummary.recentSimulations.map((sim) => ({
        id: `sim-${sim._id}`,
        type: 'simulation',
        title: `Simulation completed · ${sim.results?.throughputRps?.toLocaleString?.() ?? 0} req/s`,
        detail: sim.results?.bottleneck ? `Bottleneck: ${sim.results.bottleneck}` : 'No bottleneck',
        createdAt: sim.createdAt
      })),
      ...archSummary.recentAnalyses.map((run) => ({
        id: `ana-${run._id}`,
        type: 'analysis',
        title: `Analysis ${run.status.toLowerCase()} · ${run.architectureName || 'Architecture'}`,
        detail: `Score ${run.summary?.score ?? 100}/100 · ${run.summary?.errors ?? 0} error(s)`,
        createdAt: run.createdAt
      }))
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);

    const payload = {
      status: 'success',
      summary: {
        architectureCount: archSummary.architectureCount,
        simulationCount: simSummary.simulationCount,
        analysisCount: archSummary.analysisCount,
        blueprintCount,
        simulation: simSummary.degraded ? null : (simSummary.recentSimulations[0] ?? null),
        degraded: Boolean(simSummary.degraded),
        latestSimulation: simSummary.degraded ? null : (simSummary.recentSimulations[0] ?? null),
        latestAnalysis: archSummary.recentAnalyses[0]
          ? {
              id: archSummary.recentAnalyses[0]._id.toString(),
              architectureName: archSummary.recentAnalyses[0].architectureName,
              status: archSummary.recentAnalyses[0].status,
              score: archSummary.recentAnalyses[0].summary?.score ?? 100,
              errors: archSummary.recentAnalyses[0].summary?.errors ?? 0,
              warnings: archSummary.recentAnalyses[0].summary?.warnings ?? 0,
              analyzedAt: archSummary.recentAnalyses[0].createdAt
            }
          : null,
        recentArchitectures: archSummary.recentArchitectures,
        recentActivity
      }
    };

    if (!payload.summary.degraded) {
      await cache.set(userId, payload);
    }

    res.setHeader('X-Cache', 'MISS');
    return res.json(payload);
  };
}

export const getDashboardSummary = createDashboardHandler();
