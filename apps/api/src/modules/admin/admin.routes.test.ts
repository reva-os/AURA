import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { adminOverviewResponseSchema } from '@aura/shared';
import { db } from '@aura/db';
import argon2 from 'argon2';
import { createApp } from '../../app.js';

const auth = {
  accessSecret: 'test-access-secret-with-at-least-32-characters',
  accessTtlSeconds: 900,
  refreshCookieName: 'aura_refresh',
  refreshSecret: 'test-refresh-secret-with-at-least-32-characters',
  refreshTtlDays: 30,
  secureCookies: false,
};

describe('admin analytics authorization', () => {
  const app = createApp({ auth, database: db, logger: false });

  beforeEach(async () => {
    await db.user.deleteMany({
      where: { email: { in: ['analytics.admin@aura.local', 'analytics.learner@aura.local'] } },
    });
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  it('allows admins to inspect real metrics and denies learners', async () => {
    const passwordHash = await argon2.hash('SecurePass123!');
    await db.user.createMany({
      data: [
        {
          email: 'analytics.admin@aura.local',
          name: 'Analytics Admin',
          passwordHash,
          role: 'ADMIN',
        },
        {
          email: 'analytics.learner@aura.local',
          name: 'Analytics Learner',
          passwordHash,
          role: 'LEARNER',
        },
      ],
    });
    const login = async (email: string) => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email, password: 'SecurePass123!' },
      });
      return response.json<{ accessToken: string }>().accessToken;
    };
    const adminToken = await login('analytics.admin@aura.local');
    const learnerToken = await login('analytics.learner@aura.local');

    const overview = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/analytics/overview',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(overview.statusCode).toBe(200);
    expect(adminOverviewResponseSchema.parse(overview.json()).users).toBeGreaterThanOrEqual(2);

    const forbidden = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/analytics/overview',
      headers: { authorization: `Bearer ${learnerToken}` },
    });
    expect(forbidden.statusCode).toBe(403);
  });
});
