import { expect, test, type Page } from '@playwright/test';

test('real pointer tile click clears a tile', async ({ page }) => {
  await page.goto('/');

  await page.locator('.tile:not([disabled])').first().click();

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
  await expect(page.locator('.hud__streak-count')).toContainText('STREAK 1');
});

test('slightly imprecise pointer tap still moves the tile', async ({ page }) => {
  await page.goto('/');

  const tile = page.locator('[data-row="2"][data-column="3"]');
  const box = await tile.boundingBox();
  expect(box).not.toBeNull();

  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 8, y);
  await page.mouse.up();

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
  await expect(page.locator('.event-pop')).toHaveCount(0);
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
  await page.waitForTimeout(180);

  await page.locator('.tile:not(.tile--exiting):not([disabled])').first().click();
  await page.waitForTimeout(50);
  const afterSecondClick = await firstTile.boundingBox();

  expect(before).not.toBeNull();
  expect(afterSecondClick).not.toBeNull();
  expect(afterSecondClick!.y).toBeLessThan(before!.y - 8);
});

test('a new tile can be clicked immediately after a normal clear', async ({ page }) => {
  await page.goto('/');

  await page.locator('[data-row="2"][data-column="3"]').click();
  await expect(page.locator('.tile--exiting')).toHaveCount(1);

  await page.locator('[data-row="2"][data-column="4"]').click();

  await expect(page.locator('.tile--exiting')).toHaveCount(2);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('a new tile can be clicked immediately after a shove clear', async ({ page }) => {
  await page.goto('/');

  await page.locator('[data-row="3"][data-column="5"]').click();
  await expect(page.locator('.event-pop')).toHaveCount(0);
  await expect(page.locator('.tile--exiting')).toHaveCount(3);

  await page.locator('[data-row="2"][data-column="3"]').click();

  await expect(page.locator('.tile--exiting')).toHaveCount(4);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('a new tile can be clicked immediately after a heart break', async ({ page }) => {
  await page.goto('/');

  await page.locator('[data-row="5"][data-column="2"]').click();
  await expect(page.locator('.event-pop--break')).toContainText('CLACK!');
  await expect(page.locator('.heart--empty')).toHaveCount(1);

  await page.locator('[data-row="2"][data-column="3"]').click();

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('shove clears do not leave the board waiting on the popup', async ({ page }) => {
  await page.goto('/');

  await page.locator('[data-row="3"][data-column="5"]').click();
  await expect(page.locator('.event-pop')).toHaveCount(0);
  await expect(page.locator('.tile--exiting')).toHaveCount(3);

  await page.waitForTimeout(520);

  await expect(page.locator('.tile--exiting')).toHaveCount(0);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('starter easy levels do not show power-up controls', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('button', { name: /use hint/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /use chain attack/i })).toHaveCount(0);
});

test('real pointer click can break a heart on the starting board', async ({ page }) => {
  await page.goto('/');

  await page.locator('[data-row="5"][data-column="2"]').click();

  await expect(page.locator('.event-pop--break')).toContainText('CLACK!');
  await expect(page.locator('.heart-break')).toHaveCount(1);
  await expect(page.locator('.game-shell')).toHaveClass(/game-shell--impact/);
  await expect(page.locator('[data-row="5"][data-column="2"]')).toHaveClass(/tile--collision-mover/);
  await expect(page.locator('.heart--empty')).toHaveCount(1);
  await expect(page.locator('.tile--exiting')).toHaveCount(0);
});

test('out of hearts shows Try Again while reset remains available', async ({ page }) => {
  await page.goto('/');

  for (let index = 0; index < 3; index += 1) {
    await page.locator('[data-row="5"][data-column="2"]').click();
    await page.waitForTimeout(400);
  }

  await expect(page.locator('.end-banner--lose')).toContainText('TRY AGAIN');
  await expect(page.getByRole('button', { name: /reset level/i })).toBeVisible();
});

test('rapid repeat click on a heartbreak tile only charges one heartbreak', async ({ page }) => {
  await page.goto('/');

  const tile = page.locator('[data-row="5"][data-column="2"]');
  const box = await tile.boundingBox();
  expect(box).not.toBeNull();

  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await page.mouse.click(x, y);
  await page.mouse.click(x, y);

  await expect(page.locator('.heart--empty')).toHaveCount(1);
  await expect(page.locator('.event-pop--break')).toHaveCount(1);
});

test('Lucky popup does not restart when cleared tiles are cleaned up', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="9"]').click();
  await page.locator('[data-row="1"][data-column="8"]').click();
  await expect(page.locator('.event-pop')).toContainText('LUCKY!');

  await page.waitForTimeout(520);

  const delayMs = await page.locator('.event-pop').evaluate((element) => {
    const delay = getComputedStyle(element).animationDelay;
    return delay.endsWith('ms') ? Number.parseFloat(delay) : Number.parseFloat(delay) * 1000;
  });
  expect(delayMs).toBeLessThan(-400);
});

test('Lucky clear zooms out on a cramped viewport and returns', async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 720 });
  await page.goto('/');

  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="9"]').click();
  await page.locator('[data-row="1"][data-column="8"]').click();

  await expect(page.locator('.event-pop')).toContainText('LUCKY!');
  await expect(page.locator('.board')).toHaveAttribute('style', /scale\(0\.\d+/);

  await page.waitForTimeout(540);

  await expect(page.locator('.board')).toHaveAttribute('style', /scale\(1\)/);
});

test('reset restores the current level after a clear', async ({ page }) => {
  await page.goto('/');

  await page.locator('.tile:not([disabled])').first().click();
  await expect(page.locator('.tile--exiting')).toHaveCount(1);

  await page.getByRole('button', { name: /reset level/i }).click();

  await expect(page.locator('.tile--exiting')).toHaveCount(0);
  await expect(page.locator('.hud__streak-count')).toContainText('STREAK 0');
});

test('level selection switches to another 10x10 map', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="1"]').click();

  await expect(page.getByRole('button', { name: /select level/i })).toContainText('LEVEL 2');
  await expect(page.locator('.tile')).not.toHaveCount(0);
});

test('medium levels expose the starting hint and Chain Attack controls', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="10"]').click();

  await expect(page.getByRole('button', { name: /select level/i })).toContainText('LEVEL 11');
  await expect(page.getByRole('button', { name: /use hint/i })).toContainText('! 1');
  await expect(page.getByRole('button', { name: /use chain attack/i })).toContainText('CHAIN 0');
});

test('power-up reward badge appears when a charged tile is collected', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="13"]').click();

  for (const [row, column] of [
    [1, 1],
    [3, 2],
    [3, 4],
    [3, 6],
  ]) {
    await page.locator(`[data-row="${row}"][data-column="${column}"]`).click();
  }

  await expect(page.locator('.reward-badge')).toContainText('HINT +1');
  await expect(page.getByRole('button', { name: /use hint/i })).toContainText('! 2');
});

test('Chain Attack accepts a near miss beside a marked chain tile', async ({ page }) => {
  await page.goto('/');
  await earnChainAttackOnMediumFour(page);

  await page.getByRole('button', { name: /use chain attack/i }).click();
  await expect(page.locator('.chain-attack-overlay')).toContainText('CLICK THOSE CHAINS!');

  const target = page.locator('[data-row="3"][data-column="12"]');
  const box = await target.boundingBox();
  expect(box).not.toBeNull();

  await page.mouse.click(box!.x + box!.width + 12, box!.y + box!.height / 2);

  await expect(page.locator('.tile--exiting')).not.toHaveCount(0);
  await expect(page.locator('.board-stage--chain-attack')).toBeVisible();
});

test('Chain Attack empty miss interrupts the mode and breaks one heart', async ({ page }) => {
  await page.goto('/');
  await earnChainAttackOnMediumFour(page);

  await page.getByRole('button', { name: /use chain attack/i }).click();
  await expect(page.locator('.chain-attack-overlay')).toContainText('CLICK THOSE CHAINS!');

  const miss = await page.locator('.board-stage').evaluate((stage) => {
    const stageRect = stage.getBoundingClientRect();
    const markedRects = Array.from(document.querySelectorAll('.tile--chain-marked')).map((element) =>
      element.getBoundingClientRect(),
    );

    for (let y = stageRect.top + 70; y < stageRect.bottom - 20; y += 34) {
      for (let x = stageRect.left + 70; x < stageRect.right - 20; x += 34) {
        const nearMarked = markedRects.some(
          (rect) => x >= rect.left - 36 && x <= rect.right + 36 && y >= rect.top - 36 && y <= rect.bottom + 36,
        );
        if (!nearMarked) return { x, y };
      }
    }

    return { x: stageRect.left + 12, y: stageRect.top + 12 };
  });

  await page.mouse.click(miss.x, miss.y);

  await expect(page.locator('.board-stage--chain-attack')).toHaveCount(0);
  await expect(page.locator('.event-pop--break')).toContainText('CLACK!');
  await expect(page.locator('.heart--empty')).toHaveCount(1);
});

test('next tile moves on the first click after a Lucky clear', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="9"]').click();
  await page.locator('[data-row="1"][data-column="8"]').click();
  await expect(page.locator('.event-pop')).toContainText('LUCKY!');
  await expect(page.locator('.tile--exiting')).toHaveCount(2);

  await page.locator('[data-row="0"][data-column="1"]').click();

  await expect(page.locator('.tile--exiting')).toHaveCount(3);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('settings menu exposes level selection and light mode', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: /settings/i }).click();
  await expect(page.locator('.settings-panel').getByRole('button', { name: /select level/i })).toBeVisible();

  await page.getByRole('button', { name: /light mode/i }).click();

  await expect(page.locator('.game-shell')).toHaveAttribute('data-theme', 'light');
});

async function earnChainAttackOnMediumFour(page: Page): Promise<void> {
  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="13"]').click();

  const moves = [
    [1, 1],
    [3, 2],
    [3, 4],
    [3, 6],
    [3, 7],
  ];

  for (const [row, column] of moves) {
    await page.locator(`[data-row="${row}"][data-column="${column}"]`).click();
  }

  await expect(page.getByRole('button', { name: /use chain attack/i })).toContainText('CHAIN 1');
  await page.waitForTimeout(520);
  await expect(page.locator('.tile--exiting')).toHaveCount(0);
}
