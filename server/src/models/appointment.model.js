import mongoose from 'mongoose';
import {
  APPOINTMENT_STATUS,
  APPOINTMENT_STATUS_LIST,
  ACTIVE_APPOINTMENT_STATUSES,
} from '../config/constants.js';

const appointmentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD'],
      index: true,
    },
    slotStart: {
      type: String, // HH:mm
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Slot start must be formatted as HH:mm'],
    },
    slotEnd: {
      type: String, // HH:mm
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Slot end must be formatted as HH:mm'],
    },
    purpose: {
      type: String,
      trim: true,
      default: 'General Consultation',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: APPOINTMENT_STATUS_LIST,
      default: APPOINTMENT_STATUS.SCHEDULED,
      index: true,
    },
    cancelledReason: {
      type: String,
      trim: true,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Denormalized fields to optimize high-volume list/search queries without heavy $lookup joins
    patientName: {
      type: String,
      index: true,
    },
    patientMobile: {
      type: String,
      index: true,
    },
    doctorName: {
      type: String,
      index: true,
    },
    departmentName: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// CRITICAL: Partial unique compound index to strictly prevent double-booking
// Any active appointment (SCHEDULED, ARRIVED, COMPLETED) locks the doctor-date-slot tuple.
// Once CANCELLED, the slot is automatically released without index collision.
appointmentSchema.index(
  { doctor: 1, date: 1, slotStart: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    },
  }
);

// High-performance search and pagination indexes
appointmentSchema.index({ date: 1, doctor: 1 });
appointmentSchema.index({ status: 1, date: 1 });
appointmentSchema.index({ patient: 1, date: -1 });
appointmentSchema.index({ department: 1, date: 1 });

export const Appointment = mongoose.model('Appointment', appointmentSchema);
