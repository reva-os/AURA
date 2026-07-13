import type { Page } from '@playwright/test';

export const demoPassword = process.env.DEMO_PASSWORD ?? 'AuraDemo!2026';

export async function login(page: Page, email = 'learner@aura.local') {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(demoPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
