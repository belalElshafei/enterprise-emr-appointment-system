import { z } from 'zod';

export const createPatientSchema = {
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').trim(),
    mobile: z.string().min(8, 'Mobile must be at least 8 digits').max(15).trim(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional().default('OTHER'),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'DOB must be YYYY-MM-DD').optional(),
    email: z.string().email('Invalid email').optional().or(z.literal('')),
    bloodGroup: z.string().optional(),
    address: z.string().optional(),
  }),
};

export const searchPatientSchema = {
  query: z.object({
    q: z.string().optional().default(''),
  }),
};
