import mongoose from 'mongoose';
import { Architecture } from './Architecture.js';
import { AnalysisRun } from './AnalysisRun.js';
import { analyzeArchitecture } from './analyzerService.js';
import { getLatestSimulationForArchitecture } from '../simulation/simulationService.js';
import { invalidateDashboardCache } from '../dashboard/dashboardCache.js';

const toClientResponse = (run) => ({
  status: 'success',
  id: run._id.toString(),
  architectureId: run.architectureId,
  findings: run.findings,
  reviews: run.reviews || {},
  summary: run.summary,
  analyzedAt: run.createdAt
});

export const runAnalysis = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  }
  const architecture = await Architecture.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });

  const [latestSim, existingCount] = await Promise.all([
    getLatestSimulationForArchitecture(req.user.userId, architecture._id.toString(), req.id),
    AnalysisRun.countDocuments({ userId: req.user.userId, architectureId: architecture._id.toString() })
  ]);

  const analysis = analyzeArchitecture(architecture, latestSim);
  const run = await AnalysisRun.create({
    userId: req.user.userId,
    architectureId: architecture._id.toString(),
    architectureName: architecture.name,
    revision: `v${existingCount + 1}`,
    findings: analysis.findings,
    reviews: {},
    summary: analysis.summary,
    status: analysis.status
  });

  await invalidateDashboardCache(req.user.userId);
  return res.status(201).json(toClientResponse(run));
};

export const getLatestAnalysis = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  }
  const architecture = await Architecture.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });

  const run = await AnalysisRun.findOne({
    userId: req.user.userId,
    architectureId: architecture._id.toString()
  }).sort({ createdAt: -1 });
  if (!run) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'No analysis runs found for this architecture.' });

  return res.json(toClientResponse(run));
};

export const getAnalysisHistory = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  }
  const architecture = await Architecture.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });

  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
  const page = Math.max(1, Number(req.query.page) || 1);
  const skip = (page - 1) * limit;

  const runs = await AnalysisRun.find({
    userId: req.user.userId,
    architectureId: architecture._id.toString()
  }).sort({ createdAt: -1 }).skip(skip).limit(limit);

  return res.json(runs.map((run) => ({
    id: run._id.toString(),
    analyzedAt: run.createdAt,
    revision: run.revision,
    errors: run.summary?.errors ?? 0,
    warnings: run.summary?.warnings ?? 0,
    passed: run.summary?.passed ?? 0,
    status: run.status
  })));
};

export const getAnalysisById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Analysis run not found.' });
  }
  const run = await AnalysisRun.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!run) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Analysis run not found.' });
  return res.json(toClientResponse(run));
};

export const updateAnalysisReview = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Analysis run not found.' });
  }
  const { findingId, state } = req.body ?? {};
  if (typeof findingId !== 'string' || !findingId || !['open', 'reviewed', 'dismissed'].includes(state)) {
    return res.status(400).json({ status: 'error', code: 'INVALID_INPUT', message: 'findingId and a valid review state (open, reviewed, dismissed) are required.' });
  }
  const run = await AnalysisRun.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!run) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Analysis run not found.' });

  run.reviews = { ...(run.reviews || {}), [findingId]: state };
  run.markModified('reviews');
  await run.save();
  return res.json(toClientResponse(run));
};
