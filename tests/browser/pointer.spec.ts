import { expect, test } from '@playwright/test';

test('real pointer tile click clears a tile', async ({ page }) => {
  await page.goto('/');

  await page.locator('.tile:not([disabled])').first().click();

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
  await expect(page.locator('.hud__streak-count')).toContainText('STREAK 1');
});

test('real pointer click can trigger a marked Chain Attack tile', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: /use chain attack/i }).click();
  await expect(page.locator('.chain-attack-overlay')).toBeVisible();

  await page.locator('.tile--chain-marked:not([disabled])').first().click();

  await expect(page.locator('.tile--exiting')).not.toHaveCount(0);
});

test('real pointer click can break a heart on the starting board', async ({ page }) => {
  await page.goto('/');

  await page.locator('[data-tile-index="3"]').click();

  await expect(page.locator('.event-pop--break')).toContainText('CLACK!');
  await expect(page.locator('.heart--empty')).toHaveCount(1);
});
