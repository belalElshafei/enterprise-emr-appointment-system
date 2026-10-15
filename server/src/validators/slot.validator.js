import { z } from 'zod';

export const getSlotsSchema = {
  query: z.object({
    doctorId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid doctor ID').optional(),
    departmentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid department ID').optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD'),
  }),
};
