import mongoose from 'mongoose';
import { SimulationRun } from '../models/SimulationRun.js';
import { simulationInputSchema, simulateArchitecture } from '../services/simulationEngine.js';
import { internalFetch } from '../clients/internalClient.js';
import { env } from '../config/env.js';

export const runSimulation = async (req, res) => {
  const { architectureId, ...rawInputs } = req.body ?? {};
  if (!mongoose.isValidObjectId(architectureId)) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: 'A valid saved architecture is required.' });
  }
  const parsedInputs = simulationInputSchema.safeParse(rawInputs);
  if (!parsedInputs.success) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: parsedInputs.error.issues[0]?.message || 'Simulation inputs are invalid.' });
  }

  const archRes = await internalFetch({
    baseUrl: env.ARCHITECTURE_SERVICE_URL,
    path: `/internal/architectures/${architectureId}`,
    method: 'GET',
    internalKey: env.INTERNAL_API_KEY,
    userId: req.user.userId,
    requestId: req.id
  });

  if (archRes.status === 404 || !archRes.json?.architecture) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  }
  if (archRes.status >= 400) {
    return res.status(502).json({ status: 'error', code: 'BAD_GATEWAY', message: 'Failed to load architecture from architecture-service.' });
  }

  const architecture = archRes.json.architecture;
  const simulation = simulateArchitecture(architecture, parsedInputs.data);
  if (!simulation.success) {
    return res.status(422).json({ status: 'error', code: 'UNPROCESSABLE_ARCHITECTURE', message: simulation.message });
  }

  const run = await SimulationRun.create({
    userId: req.user.userId,
    architectureId: String(architecture._id),
    inputs: parsedInputs.data,
    results: simulation.results
  });
  return res.status(201).json({ status: 'success', run });
};

export const listSimulationRuns = async (req, res) => {
  const { architectureId } = req.query;
  if (architectureId && !mongoose.isValidObjectId(architectureId)) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: 'Architecture ID is invalid.' });
  }
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
  const page = Math.max(1, Number(req.query.page) || 1);
  const skip = (page - 1) * limit;

  const filter = { userId: req.user.userId };
  if (architectureId) filter.architectureId = architectureId;

  const [runs, total] = await Promise.all([
    SimulationRun.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    SimulationRun.countDocuments(filter)
  ]);
  return res.json({ status: 'success', runs, total, page, limit });
};

export const getLatestSimulationInternal = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { architectureId } = req.query;
  if (!userId || !architectureId) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: 'x-user-id and architectureId are required.' });
  }
  const run = await SimulationRun.findOne({ userId: String(userId), architectureId: String(architectureId) }).sort({ createdAt: -1 });
  return res.json({ status: 'success', run });
};

export const getSimulationSummaryInternal = async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: 'x-user-id is required.' });
  }
  const [simulationCount, recentSimulations] = await Promise.all([
    SimulationRun.countDocuments({ userId: String(userId) }),
    SimulationRun.find({ userId: String(userId) }).sort({ createdAt: -1 }).limit(3)
  ]);
  return res.json({ status: 'success', simulationCount, recentSimulations });
};

export const deleteByArchitectureInternal = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { architectureId } = req.params;
  if (!userId) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: 'x-user-id is required.' });
  }
  const result = await SimulationRun.deleteMany({ userId: String(userId), architectureId });
  return res.json({ status: 'success', deletedCount: result.deletedCount });
};

export const deleteByUserInternal = async (req, res) => {
  const { userId } = req.params;
  const result = await SimulationRun.deleteMany({ userId });
  return res.json({ status: 'success', deletedCount: result.deletedCount });
};
