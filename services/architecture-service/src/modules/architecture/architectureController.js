import mongoose from 'mongoose';
import { Architecture } from './Architecture.js';
import { AnalysisRun } from './AnalysisRun.js';
import { architecturePatchSchema, architectureSchema } from './architectureValidation.js';
import { validateArchitectureGraph } from './graphValidationService.js';
import { deleteSimulationsForArchitecture } from '../simulation/simulationService.js';
import { invalidateDashboardCache } from '../dashboard/dashboardCache.js';

const invalidPayload = (res, error) => res.status(400).json({
  status: 'error',
  code: 'INVALID_INPUT',
  message: error.issues[0]?.message || 'Architecture data is invalid.'
});

export const listArchitectures = async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
  const page = Math.max(1, Number(req.query.page) || 1);
  const skip = (page - 1) * limit;

  const [architectures, total] = await Promise.all([
    Architecture.aggregate([
      { $match: { userId: req.user.userId } },
      { $sort: { updatedAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          name: 1,
          description: 1,
          createdAt: 1,
          updatedAt: 1,
          nodeCount: { $size: { $ifNull: ['$nodes', []] } }
        }
      }
    ]),
    Architecture.countDocuments({ userId: req.user.userId })
  ]);
  return res.json({ status: 'success', architectures, total, page, limit });
};

export const getArchitecture = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  }
  const architecture = await Architecture.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  return res.json({ status: 'success', architecture });
};

export const createArchitecture = async (req, res) => {
  const parsed = architectureSchema.safeParse(req.body);
  if (!parsed.success) return invalidPayload(res, parsed.error);

  const architecture = await Architecture.create({
    ...parsed.data,
    userId: req.user.userId
  });
  await invalidateDashboardCache(req.user.userId);
  return res.status(201).json({ status: 'success', architecture });
};

export const updateArchitecture = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  }
  const patch = architecturePatchSchema.safeParse(req.body);
  if (!patch.success) return invalidPayload(res, patch.error);

  const architecture = await Architecture.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });

  const candidate = architectureSchema.safeParse({
    name: patch.data.name ?? architecture.name,
    description: patch.data.description ?? architecture.description,
    nodes: patch.data.nodes ?? architecture.nodes,
    edges: patch.data.edges ?? architecture.edges
  });
  if (!candidate.success) return invalidPayload(res, candidate.error);

  architecture.set(candidate.data);
  await architecture.save();
  await invalidateDashboardCache(req.user.userId);
  return res.json({ status: 'success', architecture });
};

export const deleteArchitecture = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  }
  const architecture = await Architecture.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });

  const architectureId = architecture._id.toString();
  await Promise.all([
    AnalysisRun.deleteMany({ userId: req.user.userId, architectureId }),
    deleteSimulationsForArchitecture(req.user.userId, architectureId, req.id),
    invalidateDashboardCache(req.user.userId)
  ]);

  return res.json({ status: 'success', message: 'Architecture deleted.' });
};

export const validateArchitectureById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });
  }
  const architecture = await Architecture.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Architecture not found.' });

  const validation = validateArchitectureGraph(architecture);
  return res.json({ status: 'success', ...validation });
};
