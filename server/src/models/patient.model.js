import mongoose from 'mongoose';
import { Counter } from './counter.model.js';

const patientSchema = new mongoose.Schema(
  {
    patientId: {
      type: String,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Patient name is required'],
      trim: true,
    },
    mobile: {
      type: String,
      required: [true, 'Patient mobile number is required'],
      trim: true,
      index: true,
    },
    gender: {
      type: String,
      enum: ['MALE', 'FEMALE', 'OTHER'],
      default: 'OTHER',
    },
    dob: {
      type: String, // YYYY-MM-DD
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    bloodGroup: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Atomic sequence generation for human readable patientId (PT-000001)
patientSchema.pre('save', async function (next) {
  if (this.isNew && !this.patientId) {
    const seq = await Counter.getNextSequence('patientId');
    this.patientId = `PT-${String(seq).padStart(6, '0')}`;
  }
  next();
});

// Text index for search
patientSchema.index({ name: 'text', patientId: 'text' });
patientSchema.index({ name: 1, mobile: 1 });

export const Patient = mongoose.model('Patient', patientSchema);
