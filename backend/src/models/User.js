import mongoose from 'mongoose';

const preferencesSchema = new mongoose.Schema({
  theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
  defaultSimulationRps: { type: Number, min: 1, max: 10_000_000, default: 2500 },
  emailNotifications: { type: Boolean, default: true },
  analysisNotifications: { type: Boolean, default: true },
  simulationNotifications: { type: Boolean, default: true }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 80
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    unique: true,
    maxlength: 254
  },
  passwordHash: {
    type: String,
    required: true,
    select: false
  },
  preferences: {
    type: preferencesSchema,
    default: () => ({})
  }
}, {
  timestamps: true
});

export const User = mongoose.model('User', userSchema);
