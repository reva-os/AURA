import { expect, test } from '@playwright/test';
import { login } from './helpers.js';

test('learner can sign in and open the seeded course', async ({ page }) => {
  await login(page);
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('heading', { name: /good to see you/i })).toBeVisible();
  const courseLink = page.getByRole('link', { name: /Python for practical automation/i }).last();
  const courseHref = await courseLink.getAttribute('href');
  expect(courseHref).toBeTruthy();
  await page.goto(courseHref!);
  await expect(
    page.getByRole('heading', { name: 'Python for practical automation' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Python building blocks' })).toBeVisible();
});

test('admin can inspect redacted AI operations', async ({ page }) => {
  await login(page, 'admin@aura.local');
  await expect(page).toHaveURL(/admin/);
  await page.getByRole('link', { name: 'AI operations' }).click();
  await expect(page.getByRole('heading', { name: 'Generation health' })).toBeVisible();
  await expect(page.getByText('No raw prompts or responses are shown.')).toBeVisible();
});
