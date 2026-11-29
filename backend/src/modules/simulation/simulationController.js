import mongoose from 'mongoose';
import { SimulationRun } from './SimulationRun.js';
import { getOwnedArchitecture } from '../architecture/architectureService.js';
import { simulationInputSchema, simulateArchitecture } from './simulationEngine.js';

export const runSimulation = async (req, res) => {
  const { architectureId, ...rawInputs } = req.body ?? {};
  if (!mongoose.isValidObjectId(architectureId)) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: 'A valid saved architecture is required.' });
  }
  const parsedInputs = simulationInputSchema.safeParse(rawInputs);
  if (!parsedInputs.success) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: parsedInputs.error.issues[0]?.message || 'Simulation inputs are invalid.' });
  }

  const architecture = await getOwnedArchitecture(architectureId, req.user.userId);
  if (!architecture) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });

  const simulation = simulateArchitecture(architecture, parsedInputs.data);
  if (!simulation.success) return res.status(422).json({ status: 'error', code: 'UNPROCESSABLE_ARCHITECTURE', message: simulation.message });

  const run = await SimulationRun.create({
    userId: req.user.userId,
    architectureId: architecture._id.toString(),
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
