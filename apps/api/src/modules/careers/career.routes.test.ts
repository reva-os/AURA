import { authResponseSchema, courseCareerRecommendationsResponseSchema } from '@aura/shared';
import { db } from '@aura/db';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';

const auth = {
  accessSecret: 'test-access-secret-with-at-least-32-characters',
  accessTtlSeconds: 900,
  refreshCookieName: 'aura_refresh',
  refreshSecret: 'test-refresh-secret-with-at-least-32-characters',
  refreshTtlDays: 30,
  secureCookies: false,
};

describe('course career recommendations HTTP contract', () => {
  const app = createApp({ auth, database: db, logger: false });
  const email = 'career.learner@aura.local';

  beforeEach(async () => {
    await db.user.deleteMany({ where: { email } });
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  it('returns career matches only for a course owned by the learner', async () => {
    const register = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        ageConfirmed: true,
        email,
        name: 'Career Learner',
        password: 'SecurePass123!',
      },
    });
    const registered = authResponseSchema.parse(register.json());
    const course = await db.course.create({
      data: {
        description: 'Learn encryption, authentication, and network defence.',
        level: 'advanced',
        ownerUserId: registered.user.id,
        status: 'ACTIVE',
        subject: 'Cryptography and Network Security',
        title: 'Cryptography and Network Security',
      },
    });

    const response = await app.inject({
      headers: { authorization: `Bearer ${registered.accessToken}` },
      method: 'GET',
      url: `/api/v1/courses/${course.id}/career-recommendations`,
    });

    expect(response.statusCode).toBe(200);
    const recommendations = courseCareerRecommendationsResponseSchema.parse(response.json());
    expect(recommendations.course.id).toBe(course.id);
    expect(recommendations.matchedDomain.id).toBe('CYBER_SECURITY');
    expect(recommendations.companies.some((company) => company.region === 'INDIA')).toBe(true);
    expect(recommendations.companies.some((company) => company.region === 'INTERNATIONAL')).toBe(
      true,
    );
  });
});
