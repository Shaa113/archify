import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4003),
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid URL'),
  INTERNAL_API_KEY: z.string().min(16, 'INTERNAL_API_KEY must be at least 16 characters'),
  ARCHITECTURE_SERVICE_URL: z.string().url().default('http://localhost:4002')
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid simulation-service environment variables:', parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
