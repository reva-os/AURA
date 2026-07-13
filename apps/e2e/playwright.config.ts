import { defineConfig, devices } from '@playwright/test';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5433/aura_test';
const serverEnv = {
  DATABASE_URL: databaseUrl,
  JWT_ACCESS_SECRET: 'e2e-access-secret-at-least-32-characters',
  JWT_REFRESH_SECRET: 'e2e-refresh-secret-at-least-32-characters',
  NODE_ENV: 'test',
  REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
};

export default defineConfig({
  expect: { timeout: 10_000 },
  fullyParallel: false,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'firefox-smoke',
      testMatch: '**/smoke.spec.ts',
      use: { ...devices['Desktop Firefox'] },
    },
    { name: 'webkit-smoke', testMatch: '**/smoke.spec.ts', use: { ...devices['Desktop Safari'] } },
  ],
  reporter: [['list'], ['html', { open: 'never' }]],
  retries: process.env.CI ? 1 : 0,
  testDir: './tests',
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:3000',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'pnpm --filter @aura/api dev:test',
      env: serverEnv,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      url: 'http://127.0.0.1:4000/api/v1/ready',
    },
    {
      command: 'pnpm --filter @aura/worker dev:test',
      env: serverEnv,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'pnpm --filter @aura/web dev --hostname 127.0.0.1',
      env: { NEXT_PUBLIC_API_BASE_URL: 'http://127.0.0.1:4000/api/v1' },
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
      url: 'http://127.0.0.1:3000/login',
    },
  ],
  workers: 1,
});
