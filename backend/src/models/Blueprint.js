import mongoose from 'mongoose';

const blueprintSchema = new mongoose.Schema({
  userId: {
    type: String, // String or ObjectId depending on how user IDs are managed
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
    type: mongoose.Schema.Types.Mixed, // Stores the complete generated architecture JSON object
    required: true
  }
}, {
  timestamps: true // Adds createdAt and updatedAt
});

// Index to quickly find the latest active version of a blueprint for a user
blueprintSchema.index({ userId: 1, projectName: 1, version: -1 });

export const Blueprint = mongoose.model('Blueprint', blueprintSchema);
