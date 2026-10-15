import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/enterprise_emr'),
  JWT_ACCESS_SECRET: z.string().min(16).default('emr_super_secret_access_jwt_key_2026_xyz'),
  JWT_REFRESH_SECRET: z.string().min(16).default('emr_super_secret_refresh_jwt_key_2026_xyz'),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY_DAYS: z.coerce.number().default(7),
  CLINIC_TIMEZONE: z.string().default('Asia/Kolkata'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Environment validation failed:', JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const env = parsed.data;
