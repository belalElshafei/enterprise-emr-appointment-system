import { z } from 'zod';
import { DAYS_OF_WEEK } from '../config/constants.js';

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const sessionSchema = z.object({
  name: z.string().min(1, 'Session name is required'),
  start: z.string().regex(timeRegex, 'Start time must be in HH:mm format'),
  end: z.string().regex(timeRegex, 'End time must be in HH:mm format'),
});

const breakSchema = z.object({
  name: z.string().min(1, 'Break name is required'),
  start: z.string().regex(timeRegex, 'Start time must be in HH:mm format'),
  end: z.string().regex(timeRegex, 'End time must be in HH:mm format'),
});

const workingDaySchema = z.object({
  day: z.enum(DAYS_OF_WEEK),
  isActive: z.boolean().default(true),
  sessions: z.array(sessionSchema).default([]),
  breaks: z.array(breakSchema).default([]),
});

export const updateScheduleSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid doctor ID'),
  }),
  body: z.object({
    slotDurationMinutes: z.number().int().min(5).max(240).optional(),
    workingDays: z.array(workingDaySchema).optional(),
  }),
};
