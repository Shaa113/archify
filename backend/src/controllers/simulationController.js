import mongoose from 'mongoose';
import { Architecture } from '../models/Architecture.js';
import { SimulationRun } from '../models/SimulationRun.js';
import { simulationInputSchema, simulateArchitecture } from '../services/simulationService.js';

export const runSimulation = async (req, res) => {
  const { architectureId, ...rawInputs } = req.body ?? {};
  if (!mongoose.isValidObjectId(architectureId)) {
    return res.status(400).json({ status: 'error', message: 'A valid saved architecture is required.' });
  }
  const parsedInputs = simulationInputSchema.safeParse(rawInputs);
  if (!parsedInputs.success) {
    return res.status(400).json({ status: 'error', message: parsedInputs.error.issues[0]?.message || 'Simulation inputs are invalid.' });
  }

  const architecture = await Architecture.findOne({ _id: architectureId, userId: req.user.userId });
  if (!architecture) return res.status(404).json({ status: 'error', message: 'Architecture not found.' });

  const simulation = simulateArchitecture(architecture, parsedInputs.data);
  if (!simulation.success) return res.status(422).json({ status: 'error', message: simulation.message });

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
    return res.status(400).json({ status: 'error', message: 'Architecture ID is invalid.' });
  }
  const filter = { userId: req.user.userId };
  if (architectureId) filter.architectureId = architectureId;
  const runs = await SimulationRun.find(filter).sort({ createdAt: -1 }).limit(50);
  return res.json({ status: 'success', runs });
};