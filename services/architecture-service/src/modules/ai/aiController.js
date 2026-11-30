import mongoose from 'mongoose';
import { generateArchitecture } from './requirementService.js';
import { Blueprint } from './Blueprint.js';
import { invalidateDashboardCache } from '../dashboard/dashboardCache.js';

export const generateRequirements = async (req, res) => {
  try {
    const { projectName, description, targetUsers, preferredTechStack } = req.body ?? {};
    const userId = req.user.userId;

    if (typeof projectName !== 'string' || !projectName.trim() || typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_INPUT',
        message: 'projectName and description are required fields.'
      });
    }

    const blueprint = await generateArchitecture(userId, {
      projectName: projectName.trim(),
      description: description.trim(),
      targetUsers,
      preferredTechStack
    });

    await invalidateDashboardCache(userId);
    return res.status(201).json({
      status: 'success',
      message: 'Architecture blueprint generated successfully.',
      data: blueprint
    });
  } catch (error) {
    const statusCode = error?.statusCode || 500;
    const code = error?.code || 'AI_ERROR';
    return res.status(statusCode).json({
      status: 'error',
      code,
      message: error?.message || 'An internal server error occurred while processing your request.'
    });
  }
};

export const listBlueprints = async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const page = Math.max(1, Number(req.query.page) || 1);
  const skip = (page - 1) * limit;

  const [blueprints, total] = await Promise.all([
    Blueprint.find({ userId: req.user.userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('projectName description version createdAt updatedAt'),
    Blueprint.countDocuments({ userId: req.user.userId })
  ]);

  return res.json({ status: 'success', blueprints, total, page, limit });
};

export const getBlueprintById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Blueprint not found.' });
  }
  const blueprint = await Blueprint.findOne({
    _id: req.params.id,
    userId: req.user.userId
  });
  if (!blueprint) return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Blueprint not found.' });
  return res.json({ status: 'success', blueprint });
};
