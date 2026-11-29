import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables from .env file into process.env
dotenv.config();

// 1. Define the schema for our environment variables using Zod
// Zod is a TypeScript-first schema declaration and validation library.
// Even in standard JavaScript, it's incredibly useful for ensuring our configuration is correct before the app starts.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3000'),
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid URL"),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
});

// 2. Validate the current process.env against our schema
const parsedEnv = envSchema.safeParse(process.env);

// 3. Handle validation errors gracefully
if (!parsedEnv.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsedEnv.error.format());
  process.exit(1); // Stop the application if configuration is invalid
}

// 4. Export the validated environment variables
// Now, throughout our app, we can import `env` from this file and be 100% sure the variables exist and are of the correct type.
export const env = parsedEnv.data;
