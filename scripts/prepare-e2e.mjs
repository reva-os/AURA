import { execFileSync } from 'node:child_process';

const env = {
  ...process.env,
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5433/aura_test',
  DEMO_PASSWORD: process.env.DEMO_PASSWORD ?? 'AuraDemo!2026',
  NODE_ENV: 'test',
};

execFileSync('pnpm', ['--filter', '@aura/db', 'reset'], { env, stdio: 'inherit' });
