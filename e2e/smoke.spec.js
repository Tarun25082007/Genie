// Optional Playwright E2E smoke test (run via `npx playwright test` after installing Playwright)
import { test, expect } from '@playwright/test';

test('GENIE loads cleanly across desktop and mobile without console errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /GENIE/i })).toBeVisible();
  await expect(page.getByLabel('Enter your wish')).toBeVisible();
  await expect(page.getByLabel('LLM Router & Audio Settings')).toBeVisible();

  await page.getByLabel('LLM Router & Audio Settings').click();
  await expect(page.getByRole('dialog', { name: /Engine and Director Settings/i })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /Engine and Director Settings/i })).toBeHidden();

  expect(errors).toEqual([]);
});
