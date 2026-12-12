import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load root .env if present (does not override already set environment variables)
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  ENABLE_SWAGGER: z
    .string()
    .optional()
    .transform((val) => val !== 'false'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default(
      'postgresql://eventsphere:eventsphere_dev_password@localhost:5432/eventsphere_dev?schema=public',
    ),
  DIRECT_URL: z.string().optional(),
  TEST_DATABASE_URL: z.string().optional(),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters')
    .default('dev_only_eventsphere_secret_key_change_in_production_12345'),
  JWT_EXPIRES_IN: z.string().min(1).default('15m'),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  if (parsed.data.NODE_ENV === 'production') {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.startsWith('dev_only_')) {
      throw new Error(
        'JWT_SECRET must be explicitly configured with a strong secret in production',
      );
    }
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL must be explicitly configured in production');
    }
  }

  return parsed.data;
}

export const env = loadEnv();
