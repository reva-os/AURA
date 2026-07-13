import { Queue } from 'bullmq';
import type { GenerationQueue } from '../modules/courses/course.routes.js';

export const GENERATION_QUEUE_NAME = 'aura-generation';

export class BullGenerationQueue implements GenerationQueue {
  private readonly queue: Queue;

  constructor(redisUrl: string) {
    const url = new URL(redisUrl);
    this.queue = new Queue(GENERATION_QUEUE_NAME, {
      connection: {
        host: url.hostname,
        password: url.password || undefined,
        port: Number(url.port || 6379),
        username: url.username || undefined,
      },
    });
  }

  async add(name: string, data: { jobId: string }) {
    return this.queue.add(name, data, {
      attempts: 3,
      backoff: { delay: 1_000, type: 'exponential' },
      jobId: data.jobId,
      removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
      removeOnFail: { age: 7 * 24 * 60 * 60, count: 2_000 },
    });
  }

  async close() {
    await this.queue.close();
  }
}
