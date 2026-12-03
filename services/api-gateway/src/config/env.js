import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  INTERNAL_API_KEY: z.string().min(16, 'INTERNAL_API_KEY must be at least 16 characters'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  ARCHITECTURE_SERVICE_URL: z.string().url().default('http://localhost:4002'),
  IDENTITY_SERVICE_URL: z.string().url().optional(),
  SIMULATION_SERVICE_URL: z.string().url().optional(),
  REDIS_URL: z.string().min(1).optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(2),
  GATEWAY_AI_TIMEOUT_MS: z.coerce.number().int().positive().default(35000)
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid gateway environment variables:', parsed.error.format());
  process.exit(1);
}

export const env = {
  ...parsed.data,
  IDENTITY_SERVICE_URL: parsed.data.IDENTITY_SERVICE_URL || parsed.data.ARCHITECTURE_SERVICE_URL,
  SIMULATION_SERVICE_URL: parsed.data.SIMULATION_SERVICE_URL || parsed.data.ARCHITECTURE_SERVICE_URL
};
