import mongoose from 'mongoose';

const blueprintSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    index: true
  },
  projectName: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  version: {
    type: Number,
    required: true,
    default: 1
  },
  isActive: {
    type: Boolean,
    default: true
  },
  architecture: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  }
}, {
  timestamps: true
});

blueprintSchema.index({ userId: 1, projectName: 1, version: -1 });
blueprintSchema.index({ userId: 1, createdAt: -1 });

export const Blueprint = mongoose.model('Blueprint', blueprintSchema);
