import { OpenAICompatibleProvider } from '@aura/ai';
import { getServerEnv } from '@aura/config';
import { db } from '@aura/db';
import { Queue, Worker as BullWorker } from 'bullmq';
import type { Job } from 'bullmq';
import pino from 'pino';
import { z } from 'zod';
import { GenerationProcessor } from './processors/generation-processor.js';

const env = getServerEnv();
const logger = pino({ level: env.LOG_LEVEL, name: 'aura-worker' });

const requireSetting = (value: string | undefined, name: string) => {
  if (!value) throw new Error(`${name} is required to start the generation worker`);
  return value;
};

const redisUrl = new URL(env.REDIS_URL);
const connection = {
  host: redisUrl.hostname,
  password: redisUrl.password || undefined,
  port: Number(redisUrl.port || 6379),
  username: redisUrl.username || undefined,
};
const queue = new Queue('aura-generation', { connection });
const provider = new OpenAICompatibleProvider({
  apiKey: requireSetting(env.AI_API_KEY, 'AI_API_KEY'),
  baseURL: env.AI_BASE_URL,
  timeoutMs: env.AI_TIMEOUT_MS,
});
const processor = new GenerationProcessor({
  database: db,
  models: {
    course: requireSetting(env.AI_MODEL_COURSE, 'AI_MODEL_COURSE'),
    embedding: requireSetting(env.EMBEDDING_MODEL, 'EMBEDDING_MODEL'),
    lesson: requireSetting(env.AI_MODEL_LESSON, 'AI_MODEL_LESSON'),
    quiz: requireSetting(env.AI_MODEL_QUIZ, 'AI_MODEL_QUIZ'),
    safety: requireSetting(env.AI_MODEL_SAFETY, 'AI_MODEL_SAFETY'),
  },
  provider,
  queue: {
    add: (name, data) =>
      queue.add(name, data, {
        attempts: env.AI_MAX_RETRIES + 1,
        backoff: { delay: 1_000, type: 'exponential' },
        jobId: data.jobId,
        removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
        removeOnFail: { age: 7 * 24 * 60 * 60, count: 2_000 },
      }),
  },
});

const queuePayloadSchema = z.object({ jobId: z.uuid() });

const worker = new BullWorker(
  'aura-generation',
  async (job: Job) => {
    const payload = queuePayloadSchema.parse(job.data);
    logger.info({ jobId: payload.jobId, jobName: job.name }, 'processing generation job');
    await processor.process(job.name, payload.jobId);
  },
  { concurrency: 2, connection },
);

worker.on('completed', (job) => logger.info({ queueJobId: job.id }, 'generation job completed'));
worker.on('failed', (job, error) =>
  logger.error({ error, queueJobId: job?.id }, 'generation job failed'),
);
worker.on('ready', () => logger.info('generation worker is ready'));

const shutdown = async (signal: string) => {
  logger.info({ signal }, 'shutting down worker');
  await worker.close();
  await queue.close();
  await db.$disconnect();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
