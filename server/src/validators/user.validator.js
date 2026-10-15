import { z } from 'zod';

export const createDoctorSchema = {
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').trim(),
    email: z.string().email('Invalid email address').trim().toLowerCase(),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    departmentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid department ID'),
    specialization: z.string().min(2, 'Specialization is required').trim(),
    consultationNotesAllowed: z.boolean().optional().default(true),
  }),
};

export const createReceptionistSchema = {
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').trim(),
    email: z.string().email('Invalid email address').trim().toLowerCase(),
    password: z.string().min(6, 'Password must be at least 6 characters'),
  }),
};
