import mongoose from 'mongoose';
import { DAYS_OF_WEEK } from '../config/constants.js';
import { timeToMinutes } from '../utils/timezone.js';

const sessionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    start: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid start time format (HH:mm)'],
    },
    end: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid end time format (HH:mm)'],
    },
  },
  { _id: false }
);

const breakSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    start: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid start time format (HH:mm)'],
    },
    end: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid end time format (HH:mm)'],
    },
  },
  { _id: false }
);

const workingDaySchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: DAYS_OF_WEEK,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sessions: {
      type: [sessionSchema],
      default: [],
    },
    breaks: {
      type: [breakSchema],
      default: [],
    },
  },
  { _id: false }
);

const doctorScheduleSchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      unique: true,
      index: true,
    },
    slotDurationMinutes: {
      type: Number,
      required: true,
      default: 30,
      min: [5, 'Slot duration must be at least 5 minutes'],
      max: [240, 'Slot duration cannot exceed 240 minutes'],
    },
    workingDays: {
      type: [workingDaySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Custom validation method for working days
doctorScheduleSchema.path('workingDays').validate(function (days) {
  for (const day of days) {
    if (!day.isActive) continue;

    // Validate sessions
    const sortedSessions = [...day.sessions].sort(
      (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)
    );

    for (let i = 0; i < sortedSessions.length; i++) {
      const start = timeToMinutes(sortedSessions[i].start);
      const end = timeToMinutes(sortedSessions[i].end);

      if (start >= end) {
        throw new Error(
          `Session "${sortedSessions[i].name}" on ${day.day} has start (${sortedSessions[i].start}) >= end (${sortedSessions[i].end})`
        );
      }

      if (i > 0) {
        const prevEnd = timeToMinutes(sortedSessions[i - 1].end);
        if (start < prevEnd) {
          throw new Error(
            `Sessions overlap on ${day.day}: "${sortedSessions[i - 1].name}" and "${sortedSessions[i].name}"`
          );
        }
      }
    }

    // Validate breaks
    const sortedBreaks = [...day.breaks].sort(
      (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)
    );

    for (let i = 0; i < sortedBreaks.length; i++) {
      const bStart = timeToMinutes(sortedBreaks[i].start);
      const bEnd = timeToMinutes(sortedBreaks[i].end);

      if (bStart >= bEnd) {
        throw new Error(
          `Break "${sortedBreaks[i].name}" on ${day.day} has start (${sortedBreaks[i].start}) >= end (${sortedBreaks[i].end})`
        );
      }

      if (i > 0) {
        const prevBEnd = timeToMinutes(sortedBreaks[i - 1].end);
        if (bStart < prevBEnd) {
          throw new Error(
            `Breaks overlap on ${day.day}: "${sortedBreaks[i - 1].name}" and "${sortedBreaks[i].name}"`
          );
        }
      }

      // Check break lies within working day span
      if (sortedSessions.length > 0) {
        const earliestSessionStart = timeToMinutes(sortedSessions[0].start);
        const latestSessionEnd = timeToMinutes(
          sortedSessions[sortedSessions.length - 1].end
        );

        if (bStart < earliestSessionStart || bEnd > latestSessionEnd) {
          throw new Error(
            `Break "${sortedBreaks[i].name}" on ${day.day} must be within overall working hours (${sortedSessions[0].start} - ${sortedSessions[sortedSessions.length - 1].end})`
          );
        }
      }
    }
  }

  return true;
}, 'Invalid schedule configuration');

export const DoctorSchedule = mongoose.model('DoctorSchedule', doctorScheduleSchema);
