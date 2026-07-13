import { expect, test } from '@playwright/test';
import { login } from './helpers.js';

test('fresh deterministic course generation reaches a usable course map', async ({ page }) => {
  await login(page);
  await page.getByLabel('Primary navigation').getByRole('link', { name: 'New course' }).click();
  await page.getByLabel('Learning goal').fill('Learn Python spreadsheet automation');
  await page.getByRole('button', { name: 'Generate course map' }).click();
  await expect(page).toHaveURL(/courses\/[0-9a-f-]+/, { timeout: 30_000 });
  await expect(
    page.getByRole('heading', { name: 'Python for practical automation' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /Values and variables/ })).toBeVisible();
});

test('seeded lesson, adaptive quiz, mastery, and progress journey works', async ({ page }) => {
  await login(page);
  await page
    .getByRole('link', { name: /Python for practical automation/i })
    .last()
    .click();
  await page.getByRole('link', { name: /Values and variables/ }).click();
  await expect(page.getByRole('heading', { name: 'Values and variables' })).toBeVisible();
  await page.getByRole('button', { name: 'Take a smart quiz' }).click();
  await expect(page).toHaveURL(/quizzes\/[0-9a-f-]+/, { timeout: 30_000 });
  const questions = page.locator('fieldset');
  for (let index = 0; index < (await questions.count()); index += 1) {
    await questions.nth(index).getByRole('radio').first().check();
  }
  await page.getByRole('button', { name: /submit/i }).click();
  await expect(page.getByRole('heading', { name: /quiz complete/i })).toBeVisible();
  await page.getByRole('link', { name: /view progress/i }).click();
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible();
  await expect(page.getByText('Study speed never lowers your score.')).toBeVisible();
});

test('primary controls expose visible keyboard focus', async ({ page }) => {
  await page.goto('/login');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toBeVisible();
});
