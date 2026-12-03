import mongoose from 'mongoose';
import { Architecture } from './Architecture.js';
import { AnalysisRun } from './AnalysisRun.js';
import { analyzeArchitecture, applySuggestedChangeOperations } from './analyzerService.js';
import { architectureSchema } from './architectureValidation.js';
import { validateArchitectureGraph } from './graphValidationService.js';
import { getLatestSimulationForArchitecture } from '../simulation/simulationService.js';
import { invalidateDashboardCache } from '../dashboard/dashboardCache.js';

const toClientResponse = (run) => ({
  status: 'success',
  id: run._id.toString(),
  architectureId: run.architectureId,
  findings: run.findings,
  reviews: run.reviews || {},
  appliedFindingIds: run.appliedFindingIds || [],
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
    architectureUpdatedAt: architecture.updatedAt,
    revision: `v${existingCount + 1}`,
    findings: analysis.findings,
    reviews: {},
    appliedFindingIds: [],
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

async function resolveFindingContext({
  analysisId,
  findingId,
  userId,
  AnalysisRunModel,
  ArchitectureModel,
  isValidId
}) {
  if (!isValidId(analysisId)) {
    return { error: { status: 404, code: 'NOT_FOUND', message: 'Analysis run not found.' } };
  }
  const run = await AnalysisRunModel.findOne({ _id: analysisId, userId });
  if (!run) {
    return { error: { status: 404, code: 'NOT_FOUND', message: 'Analysis run not found.' } };
  }
  const finding = (run.findings || []).find((f) => f.id === findingId);
  if (!finding) {
    return { error: { status: 404, code: 'NOT_FOUND', message: 'Finding not found in this analysis run.' } };
  }
  if (!finding.suggestedChange) {
    return { error: { status: 422, code: 'NOT_FIXABLE', message: 'This finding requires manual review or an action outside the graph.' } };
  }
  const architecture = await ArchitectureModel.findOne({ _id: run.architectureId, userId });
  if (!architecture) {
    return { error: { status: 404, code: 'NOT_FOUND', message: 'Architecture not found.' } };
  }
  if (
    run.architectureUpdatedAt &&
    architecture.updatedAt &&
    new Date(architecture.updatedAt).getTime() !== new Date(run.architectureUpdatedAt).getTime()
  ) {
    return {
      error: {
        status: 409,
        code: 'STALE_ANALYSIS',
        message: 'The architecture has changed since this analysis ran. Please re-run analysis before applying changes.'
      }
    };
  }
  return { run, finding, architecture };
}

export function createPreviewHandler({
  AnalysisRunModel = AnalysisRun,
  ArchitectureModel = Architecture,
  isValidId = mongoose.isValidObjectId
} = {}) {
  return async (req, res) => {
    const { analysisId, findingId } = req.params;
    const ctx = await resolveFindingContext({
      analysisId,
      findingId,
      userId: req.user.userId,
      AnalysisRunModel,
      ArchitectureModel,
      isValidId
    });
    if (ctx.error) {
      return res.status(ctx.error.status).json({ status: 'error', code: ctx.error.code, message: ctx.error.message });
    }

    try {
      const result = applySuggestedChangeOperations(ctx.architecture, ctx.finding.suggestedChange, {
        deterministicIds: true
      });
      return res.json({
        status: 'success',
        summary: ctx.finding.suggestedChange.summary,
        diff: result.diff,
        resultingArchitecture: {
          nodes: result.nodes,
          edges: result.edges
        }
      });
    } catch (error) {
      return res.status(error?.statusCode || 400).json({
        status: 'error',
        code: error?.code || 'INVALID_OPERATIONS',
        message: error?.message || 'Could not preview suggested change.'
      });
    }
  };
}

export function createApplyHandler({
  AnalysisRunModel = AnalysisRun,
  ArchitectureModel = Architecture,
  invalidateCache = invalidateDashboardCache,
  isValidId = mongoose.isValidObjectId
} = {}) {
  return async (req, res) => {
    const { analysisId, findingId } = req.params;
    const ctx = await resolveFindingContext({
      analysisId,
      findingId,
      userId: req.user.userId,
      AnalysisRunModel,
      ArchitectureModel,
      isValidId
    });
    if (ctx.error) {
      return res.status(ctx.error.status).json({ status: 'error', code: ctx.error.code, message: ctx.error.message });
    }

    let applied;
    try {
      applied = applySuggestedChangeOperations(ctx.architecture, ctx.finding.suggestedChange, {
        deterministicIds: false
      });
    } catch (error) {
      return res.status(error?.statusCode || 400).json({
        status: 'error',
        code: error?.code || 'INVALID_OPERATIONS',
        message: error?.message || 'Invalid suggestedChange operations.'
      });
    }

    const parsedArch = architectureSchema.safeParse({
      name: ctx.architecture.name,
      description: ctx.architecture.description ?? '',
      nodes: applied.nodes,
      edges: applied.edges
    });
    if (!parsedArch.success) {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_INPUT',
        message: parsedArch.error.issues[0]?.message || 'Resulting architecture is invalid.'
      });
    }

    const validation = validateArchitectureGraph(parsedArch.data);
    ctx.architecture.nodes = parsedArch.data.nodes;
    ctx.architecture.edges = parsedArch.data.edges;
    ctx.architecture.validation = validation;
    await ctx.architecture.save();

    const appliedSet = new Set([...(ctx.run.appliedFindingIds || []), findingId]);
    ctx.run.appliedFindingIds = [...appliedSet];
    ctx.run.architectureUpdatedAt = ctx.architecture.updatedAt;
    await ctx.run.save();

    await invalidateCache(req.user.userId);

    return res.json({
      status: 'success',
      appliedFindingId: findingId,
      diff: applied.diff,
      architecture: ctx.architecture,
      validation
    });
  };
}

export const previewFindingChange = createPreviewHandler();
export const applyFindingChange = createApplyHandler();
