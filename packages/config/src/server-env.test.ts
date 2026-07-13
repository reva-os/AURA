import { describe, expect, it } from 'vitest';
import { parseServerEnv } from './server-env.js';

describe('server environment contract', () => {
  it('rejects short authentication secrets', () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://localhost/aura',
        REDIS_URL: 'redis://localhost:6379',
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'also-short',
      }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects raw AI payload logging outside development', () => {
    expect(() =>
      parseServerEnv({
        AI_LOG_RAW_PAYLOADS: 'true',
        DATABASE_URL: 'postgresql://localhost/aura',
        DEMO_PASSWORD: 'a-production-safe-demo-password',
        JWT_ACCESS_SECRET: 'access-secret-with-at-least-32-characters',
        JWT_REFRESH_SECRET: 'refresh-secret-with-at-least-32-characters',
        NODE_ENV: 'production',
        REDIS_URL: 'redis://localhost:6379',
      }),
    ).toThrow(/AI_LOG_RAW_PAYLOADS/);
  });
});
