import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { authResponseSchema, generateCourseResponseSchema } from '@aura/shared';
import { db } from '@aura/db';
import { createApp } from '../../app.js';

class RecordingQueue {
  readonly jobs: Array<{ data: unknown; name: string }> = [];

  async add(name: string, data: unknown) {
    this.jobs.push({ data, name });
    return { id: this.jobs.length.toString() };
  }
}

const auth = {
  accessSecret: 'test-access-secret-with-at-least-32-characters',
  accessTtlSeconds: 900,
  refreshCookieName: 'aura_refresh',
  refreshSecret: 'test-refresh-secret-with-at-least-32-characters',
  refreshTtlDays: 30,
  secureCookies: false,
};

describe('course generation HTTP contract', () => {
  const queue = new RecordingQueue();
  const app = createApp({ auth, database: db, generationQueue: queue, logger: false });

  beforeEach(async () => {
    queue.jobs.length = 0;
    await db.user.deleteMany({ where: { email: 'course.learner@aura.local' } });
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  it('persists and enqueues a safe course request for an onboarded learner', async () => {
    const register = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        ageConfirmed: true,
        email: 'course.learner@aura.local',
        name: 'Course Learner',
        password: 'SecurePass123!',
      },
    });
    const { accessToken } = authResponseSchema.parse(register.json());
    const headers = { authorization: `Bearer ${accessToken}` };
    await app.inject({
      method: 'PUT',
      url: '/api/v1/profile',
      headers,
      payload: {
        goals: ['Learn Python'],
        interests: ['automation'],
        level: 'beginner',
        pace: 'steady',
      },
    });
    await app.inject({ method: 'POST', url: '/api/v1/profile/onboarding-complete', headers });

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/courses/generate',
      headers,
      payload: {
        goal: 'Python basics for practical automation',
        lessonsPerModule: 2,
        moduleCount: 2,
        targetLevel: 'beginner',
      },
    });

    expect(response.statusCode).toBe(202);
    const generated = generateCourseResponseSchema.parse(response.json());
    expect(generated.course.status).toBe('GENERATING');
    expect(generated.job.status).toBe('QUEUED');
    expect(queue.jobs).toEqual([{ name: 'course.generate', data: { jobId: generated.job.id } }]);
  });
});
