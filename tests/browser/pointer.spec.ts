import { expect, test } from '@playwright/test';

test('real pointer tile click clears a tile', async ({ page }) => {
  await page.goto('/');

  await page.locator('.tile:not([disabled])').first().click();

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
  await expect(page.locator('.hud__streak-count')).toContainText('STREAK 1');
});

test('cleared tiles drift away from the board', async ({ page }) => {
  await page.goto('/');

  const tile = page.locator('[data-tile-index="0"]');
  const before = await tile.boundingBox();
  await tile.click();
  await page.waitForTimeout(350);
  const after = await tile.boundingBox();

  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(after!.y).toBeLessThan(before!.y - 8);
});

test('old exit animations do not restart when another tile is clicked', async ({ page }) => {
  await page.goto('/');

  const firstTile = page.locator('[data-tile-index="0"]');
  const before = await firstTile.boundingBox();
  await firstTile.click();
  await page.waitForTimeout(350);

  await page.locator('.tile:not(.tile--exiting):not([disabled])').first().click();
  await page.waitForTimeout(50);
  const afterSecondClick = await firstTile.boundingBox();

  expect(before).not.toBeNull();
  expect(afterSecondClick).not.toBeNull();
  expect(afterSecondClick!.y).toBeLessThan(before!.y - 20);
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

  const tileCount = await page.locator('.tile').count();
  await page.locator('.tile').nth(tileCount - 3).click();

  await expect(page.locator('.event-pop--break')).toContainText('CLACK!');
  await expect(page.locator('.heart--empty')).toHaveCount(1);
});
