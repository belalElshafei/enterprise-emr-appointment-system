import { z } from 'zod';
import { APPOINTMENT_STATUS_LIST } from '../config/constants.js';

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const bookAppointmentSchema = {
  body: z.object({
    existingPatientId: z.string().regex(objectIdRegex, 'Invalid patient ID').optional(),
    newPatient: z
      .object({
        name: z.string().min(2, 'Patient name is required').trim(),
        mobile: z.string().min(8, 'Patient mobile is required').trim(),
        gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional().default('OTHER'),
        dob: z.string().regex(dateRegex, 'DOB must be YYYY-MM-DD').optional(),
        email: z.string().email().optional().or(z.literal('')),
      })
      .optional(),
    doctorId: z.string().regex(objectIdRegex, 'Invalid doctor ID'),
    departmentId: z.string().regex(objectIdRegex, 'Invalid department ID').optional(),
    date: z.string().regex(dateRegex, 'Date must be formatted as YYYY-MM-DD'),
    slotStart: z.string().regex(timeRegex, 'Slot start must be HH:mm'),
    purpose: z.string().optional().default('General Consultation'),
    notes: z.string().optional().default(''),
  }),
};

export const listAppointmentsSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(10),
    sortBy: z.enum(['date', 'slotStart', 'createdAt', 'status', 'patientName']).optional().default('date'),
    order: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional().default('asc'),
    status: z.enum(APPOINTMENT_STATUS_LIST).optional(),
    doctorId: z.string().regex(objectIdRegex).optional(),
    departmentId: z.string().regex(objectIdRegex).optional(),
    startDate: z.string().regex(dateRegex).optional(),
    endDate: z.string().regex(dateRegex).optional(),
    search: z.string().optional(),
  }),
};

export const updateAppointmentSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid appointment ID'),
  }),
  body: z.object({
    purpose: z.string().optional(),
    notes: z.string().optional(),
    date: z.string().regex(dateRegex).optional(),
    slotStart: z.string().regex(timeRegex).optional(),
  }),
};

export const cancelAppointmentSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid appointment ID'),
  }),
  body: z.object({
    reason: z.string().min(1, 'Cancellation reason is required').trim(),
  }),
};

export const completeAppointmentSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid appointment ID'),
  }),
  body: z.object({
    notes: z.string().optional(),
  }),
};
