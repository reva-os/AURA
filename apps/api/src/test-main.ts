import { DeterministicTestProvider } from '@aura/ai/testing';
import { db } from '@aura/db';
import { createApp } from './app.js';
import { BullGenerationQueue } from './common/generation-queue.js';

if (process.env.NODE_ENV !== 'test') throw new Error('The deterministic API harness is test-only');
const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const queue = new BullGenerationQueue(redisUrl);
const provider = new DeterministicTestProvider();
const app = createApp({
  ai: {
    embeddingModel: 'test-embedding',
    provider,
    safetyModel: 'test-safety',
    tutorModel: 'test-tutor',
  },
  auth: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'test-access-secret-at-least-32-characters',
    accessTtlSeconds: 900,
    refreshCookieName: 'aura_refresh',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'test-refresh-secret-at-least-32-characters',
    refreshTtlDays: 30,
    secureCookies: false,
  },
  database: db,
  generationQueue: queue,
  logger: { level: 'warn' },
  webOrigin: 'http://127.0.0.1:3000',
});

await app.listen({ host: '127.0.0.1', port: 4000 });
const shutdown = async () => {
  await app.close();
  await queue.close();
  await db.$disconnect();
};
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
