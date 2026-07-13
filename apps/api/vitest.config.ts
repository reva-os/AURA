import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5433/aura_test',
      NODE_ENV: 'test',
    },
    fileParallelism: false,
  },
});
