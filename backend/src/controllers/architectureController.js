import mongoose from 'mongoose';
import { Architecture } from '../models/Architecture.js';
import { architecturePatchSchema, architectureSchema } from '../services/architectureValidation.js';

const invalidPayload = (res, error) => res.status(400).json({
  status: 'error',
  message: error.issues[0]?.message || 'Architecture data is invalid.'
});

export const listArchitectures = async (req, res) => {
  const architectures = await Architecture.aggregate([
    { $match: { userId: req.user.userId } },
    { $sort: { updatedAt: -1 } },
    {
      $project: {
        name: 1,
        description: 1,
        createdAt: 1,
        updatedAt: 1,
        nodeCount: { $size: { $ifNull: ['$nodes', []] } }
      }
    }
  ]);
  return res.json({ status: 'success', architectures });
};

export const getArchitecture = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'Architecture not found.' });
  }
  const architecture = await Architecture.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', message: 'Architecture not found.' });
  return res.json({ status: 'success', architecture });
};

export const createArchitecture = async (req, res) => {
  const parsed = architectureSchema.safeParse(req.body);
  if (!parsed.success) return invalidPayload(res, parsed.error);

  const architecture = await Architecture.create({
    ...parsed.data,
    userId: req.user.userId
  });
  return res.status(201).json({ status: 'success', architecture });
};

export const updateArchitecture = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'Architecture not found.' });
  }
  const patch = architecturePatchSchema.safeParse(req.body);
  if (!patch.success) return invalidPayload(res, patch.error);

  const architecture = await Architecture.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', message: 'Architecture not found.' });

  const candidate = architectureSchema.safeParse({
    name: patch.data.name ?? architecture.name,
    description: patch.data.description ?? architecture.description,
    nodes: patch.data.nodes ?? architecture.nodes,
    edges: patch.data.edges ?? architecture.edges
  });
  if (!candidate.success) return invalidPayload(res, candidate.error);

  architecture.set(candidate.data);
  await architecture.save();
  return res.json({ status: 'success', architecture });
};

export const deleteArchitecture = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'Architecture not found.' });
  }
  const architecture = await Architecture.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!architecture) return res.status(404).json({ status: 'error', message: 'Architecture not found.' });
  return res.json({ status: 'success', message: 'Architecture deleted.' });
};