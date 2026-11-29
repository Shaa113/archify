import { SimulationRun } from './SimulationRun.js';

export async function getLatestSimulationForArchitecture(userId, architectureId) {
  return SimulationRun.findOne({ userId, architectureId }).sort({ createdAt: -1 });
}

export async function deleteSimulationsForArchitecture(userId, architectureId) {
  return SimulationRun.deleteMany({ userId, architectureId });
}

export async function deleteUserSimulations(userId) {
  return SimulationRun.deleteMany({ userId });
}

export async function getSimulationSummaryForUser(userId) {
  const [simulationCount, recentSimulations] = await Promise.all([
    SimulationRun.countDocuments({ userId }),
    SimulationRun.find({ userId }).sort({ createdAt: -1 }).limit(3)
  ]);
  return { simulationCount, recentSimulations };
}
