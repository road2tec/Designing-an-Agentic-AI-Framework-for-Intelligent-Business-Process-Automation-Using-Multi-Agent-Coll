import dotenv from 'dotenv';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'test') {
  dotenv.config();
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
  MONGODB_DB_NAME: z.string().trim().min(1, 'MONGODB_DB_NAME is required'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().trim().min(1, 'JWT_EXPIRES_IN is required').default('24h'),
  CORS_ORIGINS: z.string().trim().min(1, 'CORS_ORIGINS is required'),
  SEED_DEMO_PASSWORD: z
    .string()
    .min(8, 'SEED_DEMO_PASSWORD must be at least 8 characters long'),
  AGENT_SERVICE_URL: z
    .string()
    .trim()
    .min(1, 'AGENT_SERVICE_URL is required')
    .default('http://127.0.0.1:8000'),
  INTERNAL_SERVICE_KEY: z
    .string()
    .min(16, 'INTERNAL_SERVICE_KEY must be at least 16 characters long'),
});

export type EnvConfig = z.infer<typeof envSchema>;

function loadEnv(): EnvConfig {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => {
      const varName = issue.path.join('.') || 'UNKNOWN';
      return `- ${varName}: ${issue.message}`;
    });
    const message = `Environment configuration validation failed:\n${issues.join('\n')}`;
    if (process.env.NODE_ENV === 'test') {
      throw new Error(message);
    }
    console.error(message);
    process.exit(1);
  }
  return parsed.data;
}

export const env: EnvConfig = loadEnv();

export function getCorsOrigins(): string[] {
  return env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}
