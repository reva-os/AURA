import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { authResponseSchema, learnerProfileResponseSchema, meResponseSchema } from '@aura/shared';
import { db } from '@aura/db';
import { createApp } from '../../app.js';

const testSecrets = {
  accessSecret: 'test-access-secret-with-at-least-32-characters',
  accessTtlSeconds: 900,
  refreshCookieName: 'aura_refresh',
  refreshSecret: 'test-refresh-secret-with-at-least-32-characters',
  refreshTtlDays: 30,
  secureCookies: false,
};

describe('authentication HTTP contract', () => {
  const app = createApp({ database: db, logger: false, auth: testSecrets });

  beforeEach(async () => {
    await db.user.deleteMany({ where: { email: 'new.learner@aura.local' } });
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  it('registers a learner and exposes the current user without password data', async () => {
    const register = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        ageConfirmed: true,
        email: 'New.Learner@aura.local',
        name: 'New Learner',
        password: 'SecurePass123!',
      },
    });

    expect(register.statusCode).toBe(201);
    const auth = authResponseSchema.parse(register.json());
    expect(auth.user).toMatchObject({
      email: 'new.learner@aura.local',
      name: 'New Learner',
      role: 'LEARNER',
    });
    expect(register.headers['set-cookie']).toContain('aura_refresh=');
    expect(register.body).not.toContain('passwordHash');

    const me = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${auth.accessToken}` },
    });

    expect(me.statusCode).toBe(200);
    expect(meResponseSchema.parse(me.json()).user.id).toBe(auth.user.id);
  });

  it('persists resumable onboarding through the authenticated profile interface', async () => {
    const register = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        ageConfirmed: true,
        email: 'new.learner@aura.local',
        name: 'New Learner',
        password: 'SecurePass123!',
      },
    });
    const { accessToken } = authResponseSchema.parse(register.json());

    const update = await app.inject({
      method: 'PUT',
      url: '/api/v1/profile',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        baselineNotes: 'I understand basic algebra.',
        goals: ['Learn Python fundamentals'],
        interests: ['automation'],
        level: 'beginner',
        pace: 'steady',
      },
    });

    expect(update.statusCode).toBe(200);
    expect(learnerProfileResponseSchema.parse(update.json()).profile).toMatchObject({
      onboardingComplete: false,
      pace: 'steady',
    });
  });
});
