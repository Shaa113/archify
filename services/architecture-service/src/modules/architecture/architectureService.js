import mongoose from 'mongoose';
import { Architecture } from './Architecture.js';
import { AnalysisRun } from './AnalysisRun.js';

export async function getOwnedArchitecture(architectureId, userId) {
  if (!mongoose.isValidObjectId(architectureId)) return null;
  return Architecture.findOne({ _id: architectureId, userId });
}

export async function deleteUserArchitecturesAndAnalyses(userId) {
  return Promise.all([
    Architecture.deleteMany({ userId }),
    AnalysisRun.deleteMany({ userId })
  ]);
}

export async function getArchitectureSummaryForUser(userId) {
  const [architectureCount, analysisCount, recentArchitectures, recentAnalyses] = await Promise.all([
    Architecture.countDocuments({ userId }),
    AnalysisRun.countDocuments({ userId }),
    Architecture.aggregate([
      { $match: { userId } },
      { $sort: { updatedAt: -1 } },
      { $limit: 4 },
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
    AnalysisRun.find({ userId }).sort({ createdAt: -1 }).limit(3)
  ]);
  return { architectureCount, analysisCount, recentArchitectures, recentAnalyses };
}
