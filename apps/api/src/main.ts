import { getServerEnv } from '@aura/config';
import { db } from '@aura/db';
import { OpenAICompatibleProvider } from '@aura/ai';
import { createApp } from './app.js';
import { BullGenerationQueue } from './common/generation-queue.js';

const env = getServerEnv();
const requireSetting = (value: string | undefined, name: string) => {
  if (!value) throw new Error(`${name} is required to start the AURA API`);
  return value;
};
const aiProvider = new OpenAICompatibleProvider({
  apiKey: requireSetting(env.AI_API_KEY, 'AI_API_KEY'),
  baseURL: env.AI_BASE_URL,
  timeoutMs: env.AI_TIMEOUT_MS,
});
const generationQueue = new BullGenerationQueue(env.REDIS_URL);
const app = createApp({
  ai: {
    embeddingModel: requireSetting(env.EMBEDDING_MODEL, 'EMBEDDING_MODEL'),
    provider: aiProvider,
    safetyModel: requireSetting(env.AI_MODEL_SAFETY, 'AI_MODEL_SAFETY'),
    tutorModel: requireSetting(env.AI_MODEL_TUTOR, 'AI_MODEL_TUTOR'),
  },
  auth: {
    accessSecret: env.JWT_ACCESS_SECRET,
    accessTtlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
    refreshCookieName: 'aura_refresh',
    refreshSecret: env.JWT_REFRESH_SECRET,
    refreshTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
    secureCookies: env.NODE_ENV === 'production',
  },
  database: db,
  generationQueue,
  generalRateLimitPerMinute: env.GENERAL_RATE_LIMIT_PER_MINUTE,
  usageLimits: {
    contentGenerationsPerDay: env.CONTENT_GENERATION_DAILY_LIMIT,
    courseGenerationsPerDay: env.COURSE_GENERATION_DAILY_LIMIT,
    tutorMessagesPerHour: env.TUTOR_MESSAGES_HOURLY_LIMIT,
  },
  logger: { level: env.LOG_LEVEL },
  webOrigin: env.WEB_ORIGIN,
});

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'shutting down API');
  await app.close();
  await generationQueue.close();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ host: env.API_HOST, port: env.API_PORT });
} catch (error) {
  app.log.error(error, 'failed to start API');
  process.exit(1);
}
