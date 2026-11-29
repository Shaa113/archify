import { env } from '../../config/env.js';
import { internalFetch } from '../../clients/internalClient.js';

export async function getLatestSimulationForArchitecture(userId, architectureId, requestId) {
  try {
    const res = await internalFetch({
      baseUrl: env.SIMULATION_SERVICE_URL,
      path: `/internal/simulations/latest?architectureId=${encodeURIComponent(architectureId)}`,
      method: 'GET',
      internalKey: env.INTERNAL_API_KEY,
      userId,
      requestId
    });
    return res.json?.run ?? null;
  } catch {
    // Graceful degradation: analyzer still works without simulation data
    return null;
  }
}

export async function deleteSimulationsForArchitecture(userId, architectureId, requestId) {
  return internalFetch({
    baseUrl: env.SIMULATION_SERVICE_URL,
    path: `/internal/simulations/by-architecture/${encodeURIComponent(architectureId)}`,
    method: 'DELETE',
    internalKey: env.INTERNAL_API_KEY,
    userId,
    requestId
  });
}

export async function deleteUserSimulations(userId, requestId) {
  return internalFetch({
    baseUrl: env.SIMULATION_SERVICE_URL,
    path: `/internal/simulations/by-user/${encodeURIComponent(userId)}`,
    method: 'DELETE',
    internalKey: env.INTERNAL_API_KEY,
    requestId
  });
}

export async function getSimulationSummaryForUser(userId, requestId) {
  try {
    const res = await internalFetch({
      baseUrl: env.SIMULATION_SERVICE_URL,
      path: '/internal/simulations/summary',
      method: 'GET',
      internalKey: env.INTERNAL_API_KEY,
      userId,
      requestId
    });
    return {
      simulationCount: res.json?.simulationCount ?? 0,
      recentSimulations: res.json?.recentSimulations ?? [],
      degraded: false
    };
  } catch {
    // Graceful degradation: dashboard returns architecture data + simulation: null, degraded: true
    return {
      simulationCount: 0,
      recentSimulations: [],
      degraded: true
    };
  }
}
