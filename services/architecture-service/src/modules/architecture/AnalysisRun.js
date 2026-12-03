import mongoose from 'mongoose';

const analysisRunSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true
  },
  architectureId: {
    type: String,
    required: true
  },
  architectureName: {
    type: String,
    default: ''
  },
  architectureUpdatedAt: {
    type: Date
  },
  revision: {
    type: String,
    default: 'v1'
  },
  findings: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  reviews: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  appliedFindingIds: {
    type: [String],
    default: []
  },
  summary: {
    errors: { type: Number, default: 0 },
    warnings: { type: Number, default: 0 },
    passed: { type: Number, default: 0 },
    suggestions: { type: Number, default: 0 },
    score: { type: Number, default: 100 }
  },
  status: {
    type: String,
    enum: ['Completed', 'Completed with errors'],
    default: 'Completed'
  }
}, {
  timestamps: true
});

analysisRunSchema.index({ userId: 1, architectureId: 1, createdAt: -1 });

export const AnalysisRun = mongoose.model('AnalysisRun', analysisRunSchema);
