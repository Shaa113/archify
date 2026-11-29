import mongoose from 'mongoose';

const simulationRunSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  architectureId: { type: String, required: true, index: true },
  inputs: { type: mongoose.Schema.Types.Mixed, required: true },
  results: { type: mongoose.Schema.Types.Mixed, required: true }
}, { timestamps: true });

simulationRunSchema.index({ userId: 1, architectureId: 1, createdAt: -1 });
simulationRunSchema.index({ userId: 1, createdAt: -1 });

export const SimulationRun = mongoose.model('SimulationRun', simulationRunSchema);
