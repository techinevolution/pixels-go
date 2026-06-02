import { expect, test, type Page } from '@playwright/test';

test('real pointer tile click clears a tile', async ({ page }) => {
  await page.goto('/');

  await clickMove(page, 'clear');

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
  await expect(page.locator('.hud__streak-count')).toContainText('STREAK 1');
});

test('slightly imprecise pointer tap still moves the tile', async ({ page }) => {
  await page.goto('/');

  const move = await findMove(page, 'clear');
  const tile = tileLocator(page, move);
  const box = await tile.boundingBox();
  expect(box).not.toBeNull();

  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 18, y);
  await page.mouse.up();

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('cleared tiles drift away from the board', async ({ page }) => {
  await page.goto('/');

  const move = await findMove(page, 'clear');
  const tile = tileLocator(page, move);
  const before = await tile.boundingBox();
  await tile.click();
  await page.waitForTimeout(160);
  const after = await tile.boundingBox();

  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expectMovedAlongDirection(before!, after!, move.direction);
});

test('old exit animations do not restart when another tile is clicked', async ({ page }) => {
  await page.goto('/');

  const firstMove = await findMove(page, 'clear');
  const firstTile = tileLocator(page, firstMove);
  const before = await firstTile.boundingBox();
  await firstTile.click();
  await page.waitForTimeout(80);

  await clickMove(page);
  await page.waitForTimeout(20);
  const afterSecondClick = await firstTile.boundingBox();

  expect(before).not.toBeNull();
  expect(afterSecondClick).not.toBeNull();
  expectMovedAlongDirection(before!, afterSecondClick!, firstMove.direction);
});

test('a new tile can be clicked immediately after a normal clear', async ({ page }) => {
  await page.goto('/');

  await clickMove(page, 'clear');
  await expect(page.locator('.tile--exiting')).toHaveCount(1);

  await clickMove(page, 'clear');

  await expect(page.locator('.tile--exiting')).toHaveCount(2);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('a new tile can be clicked immediately after a shove clear', async ({ page }) => {
  await page.goto('/');

  const shove = await clickMove(page, 'shove-clear');
  await expect(page.locator('.event-pop')).toHaveCount(0);
  await expect(page.locator('.tile--exiting')).toHaveCount(shove.tileCount);

  const next = await clickMove(page);

  await expect(page.locator('.tile--exiting')).toHaveCount(shove.tileCount + next.tileCount);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('rapid safe taps keep processing without waiting for old exits to finish', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="9"]').click();

  let expectedStreak = 0;

  for (let index = 0; index < 6; index += 1) {
    const move = await findMove(page);
    expect(move.kind).not.toBe('heartbreak');
    expectedStreak += move.tileCount;

    const tile = tileLocator(page, move);
    const box = await tile.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);

    await expect(page.locator('.hud__streak-count')).toContainText(`STREAK ${expectedStreak}`);
  }
});

test('sloppy second tile tap after a clear still moves on the first try', async ({ page }) => {
  await page.goto('/');
  await clickMove(page, 'clear');
  await expect(page.locator('.tile--exiting')).toHaveCount(1);

  const next = await findMove(page);
  expect(next.kind).not.toBe('heartbreak');
  const tile = tileLocator(page, next);
  const box = await tile.boundingBox();
  expect(box).not.toBeNull();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 22, y + 22);
  await page.mouse.up();

  await expect(page.locator('.tile--exiting')).toHaveCount(1 + next.tileCount);
});

test('tile pointer release still moves when no click event is emitted', async ({ page }) => {
  await page.goto('/');

  const move = await findMove(page, 'clear');
  const tile = tileLocator(page, move);
  const box = await tile.boundingBox();
  expect(box).not.toBeNull();

  await tile.evaluate((element, point) => {
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        pointerId: 1,
        clientX: point.x,
        clientY: point.y,
      }),
    );
    element.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        cancelable: true,
        button: 0,
        pointerId: 1,
        clientX: point.x,
        clientY: point.y,
      }),
    );
  }, { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 });

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
});

test('tile still moves when pointer release lands just outside the pressed tile', async ({ page }) => {
  await page.goto('/');

  const move = await findMove(page, 'clear');
  const tile = tileLocator(page, move);
  const box = await tile.boundingBox();
  expect(box).not.toBeNull();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 34, y);
  await page.mouse.up();

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
});

test('a new tile can be clicked immediately after a heart break', async ({ page }) => {
  await page.goto('/');

  await clickMove(page, 'heartbreak');
  await expect(page.locator('.event-pop--break')).toContainText('CLACK!');
  await expect(page.locator('.heart--empty')).toHaveCount(1);

  await clickMove(page, 'clear');

  await expect(page.locator('.tile--exiting')).toHaveCount(1);
  await expect(page.locator('.event-pop')).toHaveCount(0);
});

test('shove clears do not leave the board waiting on the popup', async ({ page }) => {
  await page.goto('/');

  const shove = await clickMove(page, 'shove-clear');
  await expect(page.locator('.event-pop')).toHaveCount(0);
  await expect(page.locator('.tile--exiting')).toHaveCount(shove.tileCount);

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

  const move = await clickMove(page, 'heartbreak');

  await expect(page.locator('.event-pop--break')).toContainText('CLACK!');
  await expect(page.locator('.heart-break')).toHaveCount(1);
  await expect(page.locator('.game-shell')).toHaveClass(/game-shell--impact/);
  await expect(tileLocator(page, move)).toHaveClass(/tile--collision-mover/);
  await expect(page.locator('.heart--empty')).toHaveCount(1);
  await expect(page.locator('.tile--exiting')).toHaveCount(0);
});

test('out of hearts shows Try Again while reset remains available', async ({ page }) => {
  await page.goto('/');

  for (let index = 0; index < 3; index += 1) {
    await clickMove(page, 'heartbreak');
    await page.waitForTimeout(400);
  }

  await expect(page.locator('.end-banner--lose')).toContainText('TRY AGAIN');
  await expect(page.getByRole('button', { name: /reset level/i })).toBeVisible();
});

test('rapid repeat click on a heartbreak tile only charges one heartbreak', async ({ page }) => {
  await page.goto('/');

  const move = await findMove(page, 'heartbreak');
  const tile = tileLocator(page, move);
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
  await clickMove(page, 'lucky');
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
  await clickMove(page, 'lucky');

  await expect(page.locator('.event-pop')).toContainText('LUCKY!');
  await expect(page.locator('.board')).toHaveAttribute('style', /scale\(0\.\d+/);

  await page.waitForTimeout(540);

  await expect(page.locator('.board')).toHaveAttribute('style', /scale\(1\)/);
});

test('reset restores the current level after a clear', async ({ page }) => {
  await page.goto('/');

  await clickMove(page, 'clear');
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

test.skip('medium levels expose the starting hint and Chain Attack controls', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="10"]').click();

  await expect(page.getByRole('button', { name: /select level/i })).toContainText('LEVEL 11');
  await expect(page.getByRole('button', { name: /use hint/i })).toContainText('! 1');
  await expect(page.getByRole('button', { name: /use chain attack/i })).toContainText('CHAIN 0');
});

test.skip('power-up reward badge appears when a charged tile is collected', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="13"]').click();

  await collectReward(page, 'HINT +1');

  await expect(page.locator('.reward-badge')).toContainText('HINT +1');
  await expect(page.getByRole('button', { name: /use hint/i })).toContainText('! 2');
});

test.skip('Chain Attack accepts a near miss beside a marked chain tile', async ({ page }) => {
  await page.goto('/');
  await earnChainAttackOnMediumFour(page);

  await page.getByRole('button', { name: /use chain attack/i }).click();
  await expect(page.locator('.chain-attack-overlay')).toContainText('CLICK THOSE CHAINS!');

  const target = page.locator('.tile--chain-marked').first();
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
  const lucky = await clickMove(page, 'lucky');
  await expect(page.locator('.event-pop')).toContainText('LUCKY!');
  await expect(page.locator('.tile--exiting')).toHaveCount(lucky.tileCount);

  const next = await clickMove(page);

  await expect(page.locator('.tile--exiting')).toHaveCount(lucky.tileCount + next.tileCount);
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
  await page.evaluate(() => {
    window.localStorage.setItem('pixelsGoE2EInventory', JSON.stringify({ chainAttacks: 1 }));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /select level/i }).click();
  await page.locator('[data-level-index="13"]').click();

  await expect(page.getByRole('button', { name: /use chain attack/i })).toContainText('CHAIN 1');
  await page.waitForTimeout(520);
  await expect(page.locator('.tile--exiting')).toHaveCount(0);
}

type Direction = 'up' | 'right' | 'down' | 'left';
type MoveKind = 'clear' | 'shove-clear' | 'lucky' | 'heartbreak';

interface BrowserMove {
  row: number;
  column: number;
  direction: Direction;
  kind: MoveKind;
  tileCount: number;
  charged: boolean;
}

async function clickMove(page: Page, preferredKind?: MoveKind): Promise<BrowserMove> {
  const move = await findMove(page, preferredKind);
  await tileLocator(page, move).click();
  return move;
}

async function findMove(page: Page, preferredKind?: MoveKind): Promise<BrowserMove> {
  const move = await page.locator('.board').evaluate((board, preferred) => {
    type Direction = 'up' | 'right' | 'down' | 'left';
    type MoveKind = 'clear' | 'shove-clear' | 'lucky' | 'heartbreak';
    interface Tile {
      row: number;
      column: number;
      direction: Direction;
      charged: boolean;
    }
    interface Move {
      row: number;
      column: number;
      direction: Direction;
      kind: MoveKind;
      tileCount: number;
      charged: boolean;
    }

    const tiles: Tile[] = Array.from(board.querySelectorAll<HTMLButtonElement>('.tile:not(.tile--exiting):not([disabled])')).map(
      (tile) => ({
        row: Number(tile.dataset.row),
        column: Number(tile.dataset.column),
        direction: tile.dataset.direction as Direction,
        charged: tile.classList.contains('tile--charged'),
      }),
    );
    const cellSize = 56;
    const gap = 8;
    const rows = Math.round((Number.parseFloat((board as HTMLElement).style.height) + gap) / cellSize);
    const columns = Math.round((Number.parseFloat((board as HTMLElement).style.width) + gap) / cellSize);
    const vector = (direction: Direction) => {
      if (direction === 'up') return { row: -1, column: 0 };
      if (direction === 'right') return { row: 0, column: 1 };
      if (direction === 'down') return { row: 1, column: 0 };
      return { row: 0, column: -1 };
    };
    const opposite = (direction: Direction): Direction => {
      if (direction === 'up') return 'down';
      if (direction === 'right') return 'left';
      if (direction === 'down') return 'up';
      return 'right';
    };
    const inside = (row: number, column: number) => row >= 0 && row < rows && column >= 0 && column < columns;
    const at = (row: number, column: number, ignored: Tile[] = []) =>
      tiles.find((tile) => tile.row === row && tile.column === column && !ignored.includes(tile));
    const firstBlocking = (source: Tile, ignored: Tile[] = []) => {
      const step = vector(source.direction);
      let row = source.row + step.row;
      let column = source.column + step.column;

      while (inside(row, column)) {
        const blocker = at(row, column, ignored);
        if (blocker) return blocker;
        row += step.row;
        column += step.column;
      }

      return undefined;
    };
    const shoveLine = (source: Tile) => {
      const step = vector(source.direction);
      const line = [source];
      let row = source.row + step.row;
      let column = source.column + step.column;

      while (inside(row, column)) {
        const tile = at(row, column);
        if (tile) {
          if (tile.direction !== source.direction) return { kind: 'heartbreak' as const, line };
          line.push(tile);
        }
        row += step.row;
        column += step.column;
      }

      return line.length > 1 ? { kind: 'shove-clear' as const, line } : null;
    };
    const canLucky = (source: Tile, hit: Tile) =>
      hit.direction !== source.direction &&
      hit.direction !== opposite(source.direction) &&
      firstBlocking(source, [hit]) === undefined &&
      firstBlocking(hit, [source]) === undefined;
    const moves: Move[] = [];

    for (const tile of tiles) {
      const hit = firstBlocking(tile);
      const shove = shoveLine(tile);
      if (!hit) moves.push({ ...tile, kind: 'clear', tileCount: 1 });
      else if (shove?.kind === 'shove-clear') moves.push({ ...tile, kind: 'shove-clear', tileCount: shove.line.length });
      else if (canLucky(tile, hit)) moves.push({ ...tile, kind: 'lucky', tileCount: 2 });
      else moves.push({ ...tile, kind: 'heartbreak', tileCount: 0 });
    }

    const wanted = preferred as MoveKind | undefined;
    const preferredMove = wanted ? moves.find((move) => move.kind === wanted) : null;
    return (
      preferredMove ??
      moves.find((move) => move.charged && move.kind !== 'heartbreak') ??
      moves.find((move) => move.kind === 'shove-clear') ??
      moves.find((move) => move.kind === 'lucky') ??
      moves.find((move) => move.kind === 'clear') ??
      moves[0] ??
      null
    );
  }, preferredKind ?? null);

  expect(move, `No ${preferredKind ?? 'playable'} move found on current board`).not.toBeNull();
  return move!;
}

async function collectReward(page: Page, rewardText: string): Promise<void> {
  for (let index = 0; index < 32; index += 1) {
    const rewardVisible = await page.locator('.reward-badge').filter({ hasText: rewardText }).count();
    if (rewardVisible > 0) return;

    const move = await findMove(page);
    await tileLocator(page, move).click();
    await page.waitForTimeout(40);
  }

  await expect(page.locator('.reward-badge')).toContainText(rewardText);
}

function tileLocator(page: Page, move: Pick<BrowserMove, 'row' | 'column'>) {
  return page.locator(`[data-row="${move.row}"][data-column="${move.column}"]`);
}

function expectMovedAlongDirection(
  before: NonNullable<Awaited<ReturnType<ReturnType<Page['locator']>['boundingBox']>>>,
  after: NonNullable<Awaited<ReturnType<ReturnType<Page['locator']>['boundingBox']>>>,
  direction: Direction,
): void {
  if (direction === 'up') expect(after.y).toBeLessThan(before.y - 4);
  if (direction === 'right') expect(after.x).toBeGreaterThan(before.x + 4);
  if (direction === 'down') expect(after.y).toBeGreaterThan(before.y + 4);
  if (direction === 'left') expect(after.x).toBeLessThan(before.x - 4);
}
