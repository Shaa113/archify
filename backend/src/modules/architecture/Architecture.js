import mongoose from 'mongoose';

const architectureSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 120
  },
  description: {
    type: String,
    default: '',
    maxlength: 1000
  },
  nodes: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  edges: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  }
}, {
  timestamps: true
});

architectureSchema.index({ userId: 1, updatedAt: -1 });

export const Architecture = mongoose.model('Architecture', architectureSchema);