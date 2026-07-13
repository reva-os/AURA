import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

const workspaceEnvPath = fileURLToPath(new URL('../../../.env', import.meta.url));

loadDotenv({ path: workspaceEnvPath, quiet: true });

const booleanFromString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z
    .string()
    .url()
    .refine((value) => /^postgres(ql)?:\/\//.test(value), 'Expected a PostgreSQL URL'),
  TEST_DATABASE_URL: z
    .string()
    .url()
    .refine((value) => /^postgres(ql)?:\/\//.test(value), 'Expected a PostgreSQL URL')
    .optional(),
  REDIS_URL: z
    .string()
    .url()
    .refine((value) => /^rediss?:\/\//.test(value), 'Expected a Redis URL'),
  API_HOST: z.string().default('0.0.0.0'),
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  DEMO_PASSWORD: z.string().min(12).default('AuraDemo!2026'),
  AI_PROVIDER: z.literal('openai-compatible').default('openai-compatible'),
  AI_BASE_URL: z.url().default('https://api.openai.com/v1'),
  AI_API_KEY: z.string().optional(),
  AI_MODEL_COURSE: z.string().optional(),
  AI_MODEL_LESSON: z.string().optional(),
  AI_MODEL_QUIZ: z.string().optional(),
  AI_MODEL_TUTOR: z.string().optional(),
  AI_MODEL_SAFETY: z.string().optional(),
  EMBEDDING_MODEL: z.string().optional(),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  AI_LOG_RAW_PAYLOADS: booleanFromString,
  GENERAL_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
  COURSE_GENERATION_DAILY_LIMIT: z.coerce.number().int().positive().default(10),
  CONTENT_GENERATION_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
  TUTOR_MESSAGES_HOURLY_LIMIT: z.coerce.number().int().positive().default(60),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(input: NodeJS.ProcessEnv | Record<string, string | undefined>) {
  const environment = serverEnvSchema.parse(input);

  if (environment.NODE_ENV === 'production' && environment.DEMO_PASSWORD === 'AuraDemo!2026') {
    throw new Error('DEMO_PASSWORD must be changed before running in production');
  }

  if (environment.NODE_ENV !== 'development' && environment.AI_LOG_RAW_PAYLOADS) {
    throw new Error('AI_LOG_RAW_PAYLOADS can only be enabled in development');
  }

  return environment;
}

export function getServerEnv() {
  return parseServerEnv(process.env);
}
