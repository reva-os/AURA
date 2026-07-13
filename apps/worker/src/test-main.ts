import { DeterministicTestProvider } from '@aura/ai/testing';
import { db } from '@aura/db';
import { Queue, Worker as BullWorker } from 'bullmq';
import type { Job } from 'bullmq';
import { z } from 'zod';
import { GenerationProcessor } from './processors/generation-processor.js';

if (process.env.NODE_ENV !== 'test')
  throw new Error('The deterministic worker harness is test-only');
const redisUrl = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');
const connection = { host: redisUrl.hostname, port: Number(redisUrl.port || 6379) };
const queue = new Queue('aura-generation', { connection });
const processor = new GenerationProcessor({
  database: db,
  models: {
    course: 'test-course',
    embedding: 'test-embedding',
    lesson: 'test-lesson',
    quiz: 'test-quiz',
    safety: 'test-safety',
  },
  provider: new DeterministicTestProvider(),
  queue: { add: (name, data) => queue.add(name, data, { jobId: data.jobId }) },
});
const payloadSchema = z.object({ jobId: z.uuid() });
const worker = new BullWorker(
  'aura-generation',
  async (job: Job) => {
    const payload = payloadSchema.parse(job.data);
    await processor.process(job.name, payload.jobId);
  },
  { connection },
);
const shutdown = async () => {
  await worker.close();
  await queue.close();
  await db.$disconnect();
};
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
