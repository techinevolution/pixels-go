# Arrow Tiles First Playable Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first browser-playable Arrow Tiles game with a testable puzzle engine, solvable generated levels, retro pixel-art presentation, pan/zoom controls, power-ups, and MP3-safe audio loading.

**Architecture:** Use a Vite TypeScript app with the puzzle rules isolated from rendering and audio. The engine returns structured move outcomes; the UI consumes those outcomes to animate clears, collisions, camera moments, HUD state, and sound effects. Generated levels use shape templates plus solver verification so playable boards are always clearable.

**Tech Stack:** Vite, TypeScript, Vitest, DOM/SVG rendering, CSS pixel-art styling, browser Pointer Events, HTMLAudioElement MP3 playback with silent missing-file handling.

---

## Scope Check

This plan covers the first playable vertical slice described in `docs/superpowers/specs/2026-05-25-arrow-tiles-game-design.md`. It intentionally keeps asset generation out of the first code slice: the app uses CSS/pixel shapes first, while the asset prompt guardrails remain in the spec for when image assets are produced.

## File Structure

- `package.json` - scripts and dev dependencies.
- `index.html` - itch.io-friendly single-page entry.
- `tsconfig.json`, `vite.config.ts`, `vitest.config.ts` - TypeScript, Vite, and Vitest config.
- `src/main.ts` - app bootstrap.
- `src/styles.css` - retro pixel-art presentation, layout, HUD, board, animation classes.
- `src/game/types.ts` - shared board, tile, move, power-up, and animation-state types.
- `src/game/direction.ts` - direction vectors and direction color metadata.
- `src/game/fixtures.ts` - deterministic test levels and first playable seed level.
- `src/game/engine.ts` - state creation, move resolution, hearts, streaks, charged tiles, power-up rewards.
- `src/game/solver.ts` - available move search, hint priority, solvability checks.
- `src/game/generator.ts` - shape templates and deterministic generated level creation.
- `src/game/audio.ts` - MP3 registry with missing-file silent no-ops.
- `src/ui/camera.ts` - pan, zoom, viewport save/restore, cinematic framing helpers.
- `src/ui/render.ts` - DOM/SVG board and HUD rendering.
- `src/ui/input.ts` - click/tap, drag-pan, wheel zoom, pinch zoom, Chain Attack forgiving targeting.
- `src/ui/app.ts` - app state loop connecting engine, renderer, input, camera, and audio.
- `src/**/*.test.ts` - focused tests beside the code they validate.

## Task 1: Project Scaffold And Tooling

**Files:**
- Create: `package.json`
- Create: `index.html`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `src/main.ts`
- Create: `src/styles.css`

- [ ] **Step 1: Create the app metadata and scripts**

Create `package.json`:

```json
{
  "name": "arrow-tiles-game",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "build": "tsc && vite build",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "jsdom": "^26.0.0",
    "typescript": "^5.9.0",
    "vite": "^7.0.0",
    "vitest": "^3.2.0"
  }
}
```

- [ ] **Step 2: Create the browser entry**

Create `index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
    <meta name="theme-color" content="#161a2b" />
    <title>Arrow Tiles</title>
  </head>
  <body>
    <main id="app" aria-label="Arrow Tiles game"></main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 3: Add TypeScript and Vite configuration**

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true
  },
  "include": ["src"]
}
```

Create `vite.config.ts`:

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
```

- [ ] **Step 4: Add the minimal app shell**

Create `src/main.ts`:

```ts
import './styles.css';

const app = document.querySelector<HTMLElement>('#app');

if (!app) {
  throw new Error('Arrow Tiles root element was not found.');
}

app.innerHTML = `
  <section class="game-shell">
    <header class="hud" aria-label="Game status">
      <div class="hud__brand">ARROW TILES</div>
      <div class="hud__hearts" aria-label="Hearts">♥ ♥ ♥</div>
      <div class="hud__meter" aria-label="Streak meter"><span></span></div>
      <button class="hud__hint" type="button" aria-label="Use hint">!</button>
    </header>
    <section class="board-stage" aria-label="Puzzle board">
      <div class="board-ready">READY</div>
    </section>
  </section>
`;
```

Create `src/styles.css`:

```css
:root {
  color-scheme: dark;
  font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  background: #101421;
  color: #f8f2d8;
}

* {
  box-sizing: border-box;
}

html,
body,
#app {
  width: 100%;
  min-width: 320px;
  height: 100%;
  margin: 0;
  overflow: hidden;
}

button {
  font: inherit;
}

.game-shell {
  display: grid;
  grid-template-rows: auto 1fr;
  width: 100%;
  height: 100%;
  background: linear-gradient(#18203a, #101421);
}

.hud {
  display: grid;
  grid-template-columns: 1fr auto minmax(120px, 220px) auto;
  gap: 12px;
  align-items: center;
  padding: 12px;
  border-bottom: 4px solid #050713;
  background: #222b4a;
}

.hud__brand {
  color: #ffe66f;
  text-shadow: 2px 2px 0 #000;
}

.hud__hearts {
  color: #ff5d73;
  letter-spacing: 4px;
}

.hud__meter {
  height: 18px;
  border: 3px solid #050713;
  background: #11182b;
}

.hud__meter span {
  display: block;
  width: 0%;
  height: 100%;
  background: #46d37d;
}

.hud__hint {
  min-width: 40px;
  height: 40px;
  border: 3px solid #050713;
  background: #72d8ff;
  color: #061221;
  box-shadow: 3px 3px 0 #050713;
}

.board-stage {
  position: relative;
  overflow: hidden;
  touch-action: none;
}

.board-ready {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #f8f2d8;
  text-shadow: 3px 3px 0 #000;
  font-size: clamp(32px, 8vw, 80px);
}
```

- [ ] **Step 5: Install dependencies**

Run: `npm install`

Expected: `package-lock.json` is created and dependencies install without errors.

- [ ] **Step 6: Verify scaffold**

Run: `npm run build`

Expected: TypeScript compiles and Vite writes `dist/`.

- [ ] **Step 7: Commit scaffold**

```bash
git add package.json package-lock.json index.html tsconfig.json vite.config.ts vitest.config.ts src/main.ts src/styles.css
git commit -m "chore: scaffold arrow tiles app"
```

## Task 2: Engine Types, Fixtures, And Basic Clears

**Files:**
- Create: `src/game/types.ts`
- Create: `src/game/direction.ts`
- Create: `src/game/fixtures.ts`
- Create: `src/game/engine.ts`
- Create: `src/game/engine.test.ts`

- [ ] **Step 1: Write failing tests for clear paths and bad collisions**

Create `src/game/engine.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createGameState, resolveTileTap } from './engine';
import { basicCollisionLevel, basicExitLevel } from './fixtures';

describe('engine basic movement', () => {
  it('removes a tile when its path to the board edge is clear', () => {
    const state = createGameState(basicExitLevel);
    const result = resolveTileTap(state, 'solo-right');

    expect(result.kind).toBe('clear');
    expect(state.tiles.find((tile) => tile.id === 'solo-right')?.status).toBe('exiting');
    expect(state.hearts).toBe(3);
    expect(state.streak.count).toBe(1);
  });

  it('keeps the board intact and removes one heart on a bad collision', () => {
    const state = createGameState(basicCollisionLevel);
    const result = resolveTileTap(state, 'blocked-right');

    expect(result.kind).toBe('bad-collision');
    expect(state.hearts).toBe(2);
    expect(state.streak.count).toBe(0);
    expect(state.tiles.map((tile) => [tile.id, tile.status, tile.row, tile.column])).toEqual([
      ['blocked-right', 'active', 1, 1],
      ['wall-left', 'active', 1, 3],
    ]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/game/engine.test.ts`

Expected: FAIL because `src/game/engine.ts` and fixtures are not created yet.

- [ ] **Step 3: Create shared types and direction helpers**

Create `src/game/types.ts`:

```ts
export type Direction = 'up' | 'right' | 'down' | 'left';

export type TileStatus = 'active' | 'exiting' | 'removed';

export type PowerUpKind = 'heart' | 'hint' | 'chainAttack';

export interface Tile {
  id: string;
  row: number;
  column: number;
  direction: Direction;
  status: TileStatus;
  charged?: boolean;
  pendingPowerUp?: PowerUpKind;
}

export interface LevelDefinition {
  id: string;
  title: string;
  rows: number;
  columns: number;
  hearts: number | 'infinite';
  tiles: Array<Omit<Tile, 'status'>>;
}

export interface StreakState {
  count: number;
  meter: number;
  threshold: number;
}

export interface InventoryState {
  hints: number;
  chainAttacks: number;
}

export interface GameState {
  level: LevelDefinition;
  hearts: number | 'infinite';
  maxHearts: number;
  streak: StreakState;
  inventory: InventoryState;
  tiles: Tile[];
  lastEvent: MoveResult | null;
}

export interface BoardPoint {
  row: number;
  column: number;
}

export type MoveResult =
  | { kind: 'clear'; tileIds: string[] }
  | { kind: 'bad-collision'; tileIds: string[]; hitTileId: string }
  | { kind: 'ignored'; tileId: string; reason: 'missing' | 'inactive' };
```

Create `src/game/direction.ts`:

```ts
import type { BoardPoint, Direction } from './types';

export const directionColors: Record<Direction, string> = {
  up: '#ffd84d',
  right: '#ff4f5f',
  down: '#38d66b',
  left: '#45a3ff',
};

export function directionVector(direction: Direction): BoardPoint {
  switch (direction) {
    case 'up':
      return { row: -1, column: 0 };
    case 'right':
      return { row: 0, column: 1 };
    case 'down':
      return { row: 1, column: 0 };
    case 'left':
      return { row: 0, column: -1 };
  }
}

export function isInsideBoard(point: BoardPoint, rows: number, columns: number): boolean {
  return point.row >= 0 && point.column >= 0 && point.row < rows && point.column < columns;
}
```

- [ ] **Step 4: Create deterministic fixtures**

Create `src/game/fixtures.ts`:

```ts
import type { LevelDefinition } from './types';

export const basicExitLevel: LevelDefinition = {
  id: 'basic-exit',
  title: 'Basic Exit',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [{ id: 'solo-right', row: 1, column: 1, direction: 'right' }],
};

export const basicCollisionLevel: LevelDefinition = {
  id: 'basic-collision',
  title: 'Basic Collision',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'blocked-right', row: 1, column: 1, direction: 'right' },
    { id: 'wall-left', row: 1, column: 3, direction: 'left' },
  ],
};
```

- [ ] **Step 5: Implement basic engine behavior**

Create `src/game/engine.ts`:

```ts
import { directionVector, isInsideBoard } from './direction';
import type { BoardPoint, GameState, LevelDefinition, MoveResult, Tile } from './types';

export function createGameState(level: LevelDefinition): GameState {
  const maxHearts = level.hearts === 'infinite' ? 3 : level.hearts;
  return {
    level,
    hearts: level.hearts,
    maxHearts,
    streak: { count: 0, meter: 0, threshold: 5 },
    inventory: { hints: 1, chainAttacks: 0 },
    tiles: level.tiles.map((tile) => ({ ...tile, status: 'active' })),
    lastEvent: null,
  };
}

export function resolveTileTap(state: GameState, tileId: string): MoveResult {
  const tile = state.tiles.find((item) => item.id === tileId);
  if (!tile) return remember(state, { kind: 'ignored', tileId, reason: 'missing' });
  if (tile.status !== 'active') return remember(state, { kind: 'ignored', tileId, reason: 'inactive' });

  const hit = findFirstBlockingTile(state, tile);
  if (!hit) {
    markExiting(state, [tile.id]);
    incrementStreak(state, 1);
    return remember(state, { kind: 'clear', tileIds: [tile.id] });
  }

  loseHeart(state);
  resetStreak(state);
  return remember(state, { kind: 'bad-collision', tileIds: [tile.id], hitTileId: hit.id });
}

export function activeTileAt(state: GameState, point: BoardPoint): Tile | undefined {
  return state.tiles.find((tile) => tile.status === 'active' && tile.row === point.row && tile.column === point.column);
}

export function findFirstBlockingTile(state: GameState, tile: Tile): Tile | undefined {
  const vector = directionVector(tile.direction);
  let point = { row: tile.row + vector.row, column: tile.column + vector.column };

  while (isInsideBoard(point, state.level.rows, state.level.columns)) {
    const blocker = activeTileAt(state, point);
    if (blocker) return blocker;
    point = { row: point.row + vector.row, column: point.column + vector.column };
  }

  return undefined;
}

export function markExiting(state: GameState, tileIds: string[]): void {
  for (const tile of state.tiles) {
    if (tileIds.includes(tile.id)) tile.status = 'exiting';
  }
}

function incrementStreak(state: GameState, clearedTiles: number): void {
  state.streak.count += clearedTiles;
  state.streak.meter = Math.min(state.streak.threshold, state.streak.meter + clearedTiles);
}

function resetStreak(state: GameState): void {
  state.streak.count = 0;
  state.streak.meter = 0;
}

function loseHeart(state: GameState): void {
  if (state.hearts === 'infinite') return;
  state.hearts = Math.max(0, state.hearts - 1);
}

function remember<T extends MoveResult>(state: GameState, result: T): T {
  state.lastEvent = result;
  return result;
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -- src/game/engine.test.ts`

Expected: PASS for both tests.

- [ ] **Step 7: Commit engine basics**

```bash
git add src/game/types.ts src/game/direction.ts src/game/fixtures.ts src/game/engine.ts src/game/engine.test.ts
git commit -m "feat: add arrow tile engine basics"
```

## Task 3: Lucky Clears, Shove Clears, And Failed Shove Pile-Ups

**Files:**
- Modify: `src/game/types.ts`
- Modify: `src/game/fixtures.ts`
- Modify: `src/game/engine.ts`
- Modify: `src/game/engine.test.ts`

- [ ] **Step 1: Add failing tests for Lucky, shove clear, and failed shove**

Append to `src/game/engine.test.ts`:

```ts
import { luckyLevel, shoveClearLevel, shoveFailLevel } from './fixtures';

describe('engine good collisions', () => {
  it('turns a two-single-tile collision into a Lucky clear when both tiles can escape', () => {
    const state = createGameState(luckyLevel);
    const result = resolveTileTap(state, 'lucky-right');

    expect(result.kind).toBe('lucky');
    expect(result.tileIds).toEqual(['lucky-right', 'lucky-up']);
    expect(state.hearts).toBe(3);
    expect(state.tiles.filter((tile) => tile.status === 'exiting').map((tile) => tile.id)).toEqual(['lucky-right', 'lucky-up']);
  });

  it('clears a shove line when every shoved tile can exit', () => {
    const state = createGameState(shoveClearLevel);
    const result = resolveTileTap(state, 'push-right');

    expect(result.kind).toBe('shove-clear');
    expect(result.tileIds).toEqual(['push-right', 'shove-right-a', 'shove-right-b']);
    expect(state.hearts).toBe(3);
  });

  it('treats an invalid shove as a pile-up heartbreak and resets involved tiles', () => {
    const state = createGameState(shoveFailLevel);
    const result = resolveTileTap(state, 'push-right');

    expect(result.kind).toBe('shove-heartbreak');
    expect(result.tileIds).toEqual(['push-right', 'shove-right-a', 'shove-right-b']);
    expect(result.hitTileId).toBe('blocker-left');
    expect(state.hearts).toBe(2);
    expect(state.tiles.map((tile) => [tile.id, tile.status, tile.row, tile.column])).toEqual([
      ['push-right', 'active', 1, 0],
      ['shove-right-a', 'active', 1, 1],
      ['shove-right-b', 'active', 1, 2],
      ['blocker-left', 'active', 1, 3],
    ]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/game/engine.test.ts`

Expected: FAIL because `lucky`, `shove-clear`, and `shove-heartbreak` results are not implemented.

- [ ] **Step 3: Extend move result types**

Update `MoveResult` in `src/game/types.ts`:

```ts
export type MoveResult =
  | { kind: 'clear'; tileIds: string[] }
  | { kind: 'lucky'; tileIds: string[] }
  | { kind: 'shove-clear'; tileIds: string[] }
  | { kind: 'shove-heartbreak'; tileIds: string[]; hitTileId: string }
  | { kind: 'bad-collision'; tileIds: string[]; hitTileId: string }
  | { kind: 'ignored'; tileId: string; reason: 'missing' | 'inactive' };
```

- [ ] **Step 4: Add Lucky and shove fixtures**

Append to `src/game/fixtures.ts`:

```ts
export const luckyLevel: LevelDefinition = {
  id: 'lucky',
  title: 'Lucky',
  rows: 4,
  columns: 4,
  hearts: 3,
  tiles: [
    { id: 'lucky-right', row: 2, column: 0, direction: 'right' },
    { id: 'lucky-up', row: 2, column: 2, direction: 'up' },
  ],
};

export const shoveClearLevel: LevelDefinition = {
  id: 'shove-clear',
  title: 'Shove Clear',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'push-right', row: 1, column: 0, direction: 'right' },
    { id: 'shove-right-a', row: 1, column: 1, direction: 'right' },
    { id: 'shove-right-b', row: 1, column: 2, direction: 'right' },
  ],
};

export const shoveFailLevel: LevelDefinition = {
  id: 'shove-fail',
  title: 'Shove Fail',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'push-right', row: 1, column: 0, direction: 'right' },
    { id: 'shove-right-a', row: 1, column: 1, direction: 'right' },
    { id: 'shove-right-b', row: 1, column: 2, direction: 'right' },
    { id: 'blocker-left', row: 1, column: 3, direction: 'left' },
  ],
};
```

- [ ] **Step 5: Implement Lucky and shove outcomes**

In `src/game/engine.ts`, replace the collision branch inside `resolveTileTap` with:

```ts
  const shove = resolveShove(state, tile);
  if (shove.kind === 'shove-clear') {
    markExiting(state, shove.tileIds);
    incrementStreak(state, shove.tileIds.length);
    return remember(state, shove);
  }
  if (shove.kind === 'shove-heartbreak') {
    loseHeart(state);
    resetStreak(state);
    return remember(state, shove);
  }

  const lucky = resolveLucky(state, tile, hit);
  if (lucky) {
    markExiting(state, lucky.tileIds);
    incrementStreak(state, lucky.tileIds.length);
    return remember(state, lucky);
  }
```

Add these helpers to `src/game/engine.ts`:

```ts
function resolveLucky(state: GameState, source: Tile, hit: Tile): MoveResult | null {
  if (!canEscapeIgnoring(state, source, [hit.id])) return null;
  if (!canEscapeIgnoring(state, hit, [source.id])) return null;
  return { kind: 'lucky', tileIds: [source.id, hit.id] };
}

function resolveShove(state: GameState, source: Tile): MoveResult {
  const vector = directionVector(source.direction);
  const line: Tile[] = [];
  let point = { row: source.row, column: source.column };

  while (isInsideBoard(point, state.level.rows, state.level.columns)) {
    const tile = activeTileAt(state, point);
    if (!tile) break;
    if (tile.direction !== source.direction) break;
    line.push(tile);
    point = { row: point.row + vector.row, column: point.column + vector.column };
  }

  if (line.length < 2) return { kind: 'bad-collision', tileIds: [source.id], hitTileId: source.id };

  const blocker = activeTileAt(state, point);
  if (blocker) {
    return { kind: 'shove-heartbreak', tileIds: line.map((tile) => tile.id), hitTileId: blocker.id };
  }

  return { kind: 'shove-clear', tileIds: line.map((tile) => tile.id) };
}

function canEscapeIgnoring(state: GameState, tile: Tile, ignoredTileIds: string[]): boolean {
  const vector = directionVector(tile.direction);
  let point = { row: tile.row + vector.row, column: tile.column + vector.column };

  while (isInsideBoard(point, state.level.rows, state.level.columns)) {
    const blocker = activeTileAt(state, point);
    if (blocker && !ignoredTileIds.includes(blocker.id)) return false;
    point = { row: point.row + vector.row, column: point.column + vector.column };
  }

  return true;
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -- src/game/engine.test.ts`

Expected: PASS for clear, collision, Lucky, shove clear, and shove heartbreak.

- [ ] **Step 7: Commit collision rewards**

```bash
git add src/game/types.ts src/game/fixtures.ts src/game/engine.ts src/game/engine.test.ts
git commit -m "feat: add lucky and shove collision rules"
```

## Task 4: Streaks, Charged Tiles, Heart Overflow, Hints, And Chain Attack

**Files:**
- Modify: `src/game/types.ts`
- Modify: `src/game/fixtures.ts`
- Modify: `src/game/engine.ts`
- Create: `src/game/solver.ts`
- Create: `src/game/solver.test.ts`
- Modify: `src/game/engine.test.ts`

- [ ] **Step 1: Write failing tests for charged rewards and heart overflow**

Append to `src/game/engine.test.ts`:

```ts
describe('charged tile rewards', () => {
  it('charges an eligible tile when the streak meter reaches the threshold', () => {
    const state = createGameState({
      ...basicExitLevel,
      tiles: [
        { id: 'solo-right', row: 1, column: 1, direction: 'right' },
        { id: 'charge-target', row: 0, column: 0, direction: 'up' },
      ],
    });
    state.streak.threshold = 1;

    resolveTileTap(state, 'solo-right');

    expect(state.tiles.find((tile) => tile.id === 'charge-target')?.charged).toBe(true);
  });

  it('converts a full-heart Heart reward into one Hint charge', () => {
    const state = createGameState({
      ...basicExitLevel,
      tiles: [{ id: 'heart-tile', row: 1, column: 1, direction: 'right', pendingPowerUp: 'heart', charged: true }],
    });

    resolveTileTap(state, 'heart-tile');

    expect(state.hearts).toBe(3);
    expect(state.inventory.hints).toBe(2);
  });

  it('restores one heart when a Heart reward is gained below max hearts', () => {
    const state = createGameState({
      ...basicExitLevel,
      tiles: [{ id: 'heart-tile', row: 1, column: 1, direction: 'right', pendingPowerUp: 'heart', charged: true }],
    });
    state.hearts = 2;

    resolveTileTap(state, 'heart-tile');

    expect(state.hearts).toBe(3);
    expect(state.inventory.hints).toBe(1);
  });
});
```

- [ ] **Step 2: Write failing solver tests for hint priority and Chain Attack eligibility**

Create `src/game/solver.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createGameState } from './engine';
import { shoveClearLevel, luckyLevel, basicExitLevel } from './fixtures';
import { findBestHint, findCurrentChains } from './solver';

describe('solver move ranking', () => {
  it('prioritizes shove chains before Lucky and single clears', () => {
    const state = createGameState(shoveClearLevel);

    expect(findBestHint(state)).toEqual({ kind: 'shove-clear', tileIds: ['push-right', 'shove-right-a', 'shove-right-b'] });
  });

  it('returns Lucky when no chain is available', () => {
    const state = createGameState(luckyLevel);

    expect(findBestHint(state)).toEqual({ kind: 'lucky', tileIds: ['lucky-right', 'lucky-up'] });
  });

  it('returns a single clear when no stronger move is available', () => {
    const state = createGameState(basicExitLevel);

    expect(findBestHint(state)).toEqual({ kind: 'clear', tileIds: ['solo-right'] });
  });

  it('marks only chains that can currently escape during Chain Attack', () => {
    const state = createGameState(shoveClearLevel);

    expect(findCurrentChains(state)).toEqual([{ kind: 'shove-clear', tileIds: ['push-right', 'shove-right-a', 'shove-right-b'] }]);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- src/game/engine.test.ts src/game/solver.test.ts`

Expected: FAIL because reward payout and solver functions are not implemented.

- [ ] **Step 4: Implement charged reward payout**

Add to `src/game/engine.ts` and call `collectChargedReward(state, tile)` before marking a charged tile exiting:

```ts
function collectChargedReward(state: GameState, tile: Tile): void {
  if (!tile.charged || !tile.pendingPowerUp) return;

  if (tile.pendingPowerUp === 'heart') {
    if (state.hearts === 'infinite') {
      state.inventory.hints += 1;
      return;
    }
    if (state.hearts >= state.maxHearts) {
      state.inventory.hints += 1;
      return;
    }
    state.hearts += 1;
    return;
  }

  if (tile.pendingPowerUp === 'hint') {
    state.inventory.hints += 1;
    return;
  }

  state.inventory.chainAttacks += 1;
}

function chargeNextEligibleTile(state: GameState): void {
  if (state.streak.meter < state.streak.threshold) return;
  const target = state.tiles.find((tile) => tile.status === 'active' && !tile.charged);
  if (!target) return;
  target.charged = true;
  target.pendingPowerUp = 'heart';
  state.streak.meter = 0;
}
```

Update `incrementStreak`:

```ts
function incrementStreak(state: GameState, clearedTiles: number): void {
  state.streak.count += clearedTiles;
  state.streak.meter = Math.min(state.streak.threshold, state.streak.meter + clearedTiles);
  chargeNextEligibleTile(state);
}
```

- [ ] **Step 5: Expose move preview helpers for the solver**

Export `resolveLucky`, `resolveShove`, and `canEscapeIgnoring` from `src/game/engine.ts`. Add this non-mutating helper:

```ts
export function previewTileTap(state: GameState, tileId: string): MoveResult {
  const clone: GameState = {
    ...state,
    streak: { ...state.streak },
    inventory: { ...state.inventory },
    tiles: state.tiles.map((tile) => ({ ...tile })),
  };
  return resolveTileTap(clone, tileId);
}
```

- [ ] **Step 6: Implement solver priority**

Create `src/game/solver.ts`:

```ts
import { previewTileTap } from './engine';
import type { GameState, MoveResult } from './types';

type UsefulMove = Extract<MoveResult, { kind: 'clear' | 'lucky' | 'shove-clear' }>;

export function findBestHint(state: GameState): UsefulMove | null {
  const moves = usefulMoves(state);
  return (
    moves.find((move) => move.kind === 'shove-clear') ??
    moves.find((move) => move.kind === 'lucky') ??
    moves.find((move) => move.kind === 'clear') ??
    null
  );
}

export function findCurrentChains(state: GameState): UsefulMove[] {
  return usefulMoves(state).filter((move) => move.kind === 'shove-clear' && move.tileIds.length >= 2);
}

function usefulMoves(state: GameState): UsefulMove[] {
  const moves: UsefulMove[] = [];

  for (const tile of state.tiles) {
    if (tile.status !== 'active') continue;
    const result = previewTileTap(state, tile.id);
    if (result.kind === 'clear' || result.kind === 'lucky' || result.kind === 'shove-clear') {
      moves.push(result);
    }
  }

  return moves;
}
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `npm test -- src/game/engine.test.ts src/game/solver.test.ts`

Expected: PASS for charged rewards, heart overflow, hint priority, and Chain Attack current-chain discovery.

- [ ] **Step 8: Commit power-up engine**

```bash
git add src/game/types.ts src/game/fixtures.ts src/game/engine.ts src/game/engine.test.ts src/game/solver.ts src/game/solver.test.ts
git commit -m "feat: add streak rewards and chain attack solver"
```

## Task 5: Generator With Shape Templates And Solver Verification

**Files:**
- Create: `src/game/generator.ts`
- Create: `src/game/generator.test.ts`
- Modify: `src/game/fixtures.ts`

- [ ] **Step 1: Write failing generator tests**

Create `src/game/generator.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createGameState } from './engine';
import { generateLevel } from './generator';
import { findBestHint } from './solver';

describe('level generator', () => {
  it('creates a non-square shaped level with an available first move', () => {
    const level = generateLevel({ seed: 7, difficulty: 1 });
    const occupied = new Set(level.tiles.map((tile) => `${tile.row},${tile.column}`));

    expect(level.rows).toBeLessThanOrEqual(6);
    expect(level.tiles.length).toBeGreaterThanOrEqual(6);
    expect(occupied.size).toBe(level.tiles.length);
    expect(level.tiles.length).toBeLessThan(level.rows * level.columns);
    expect(findBestHint(createGameState(level))).not.toBeNull();
  });

  it('increases tile count and board size with difficulty', () => {
    const easy = generateLevel({ seed: 11, difficulty: 1 });
    const hard = generateLevel({ seed: 11, difficulty: 4 });

    expect(hard.rows * hard.columns).toBeGreaterThan(easy.rows * easy.columns);
    expect(hard.tiles.length).toBeGreaterThan(easy.tiles.length);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/game/generator.test.ts`

Expected: FAIL because `generateLevel` is not implemented.

- [ ] **Step 3: Implement deterministic shape templates**

Create `src/game/generator.ts`:

```ts
import type { Direction, LevelDefinition } from './types';

interface GenerateOptions {
  seed: number;
  difficulty: number;
}

interface Template {
  name: string;
  cells: Array<[number, number]>;
}

const templates: Template[] = [
  { name: 'compact-blob', cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1], [2, 2]] },
  { name: 'diamond', cells: [[0, 2], [1, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [3, 1], [3, 2], [3, 3], [4, 2]] },
  { name: 'ring-break', cells: [[0, 1], [0, 2], [1, 0], [1, 3], [2, 0], [2, 2], [2, 3], [3, 1], [3, 2]] },
];

const directions: Direction[] = ['up', 'right', 'down', 'left'];

export function generateLevel(options: GenerateOptions): LevelDefinition {
  const difficulty = Math.max(1, Math.min(6, Math.floor(options.difficulty)));
  const random = seeded(options.seed);
  const base = templates[Math.floor(random() * templates.length)];
  const scale = difficulty <= 2 ? 0 : difficulty - 1;
  const rows = 5 + scale;
  const columns = 5 + scale;
  const cells = expandCells(base.cells, rows, columns, difficulty);

  return {
    id: `generated-${options.seed}-${difficulty}`,
    title: `Generated ${difficulty}`,
    rows,
    columns,
    hearts: 3,
    tiles: cells.map(([row, column], index) => ({
      id: `tile-${index}`,
      row,
      column,
      direction: directionForEscape(row, column, rows, columns, directions[Math.floor(random() * directions.length)]),
    })),
  };
}

function expandCells(cells: Array<[number, number]>, rows: number, columns: number, difficulty: number): Array<[number, number]> {
  const expanded = new Set<string>();
  for (const [row, column] of cells) {
    expanded.add(`${row},${column}`);
    if (difficulty >= 3 && row + 1 < rows && (row + column) % 2 === 0) expanded.add(`${row + 1},${column}`);
    if (difficulty >= 4 && column + 1 < columns && (row + column) % 3 === 0) expanded.add(`${row},${column + 1}`);
  }
  return Array.from(expanded, (key) => key.split(',').map(Number) as [number, number]).filter(([row, column]) => row < rows && column < columns);
}

function directionForEscape(row: number, column: number, rows: number, columns: number, fallback: Direction): Direction {
  if (row === 0) return 'up';
  if (column === columns - 1) return 'right';
  if (row === rows - 1) return 'down';
  if (column === 0) return 'left';
  return fallback;
}

function seeded(seed: number): () => number {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}
```

- [ ] **Step 4: Run tests and adjust until generated levels pass solver checks**

Run: `npm test -- src/game/generator.test.ts src/game/solver.test.ts`

Expected: PASS with generated levels exposing at least one useful first move.

- [ ] **Step 5: Export first playable level**

Add to `src/game/fixtures.ts`:

```ts
import { generateLevel } from './generator';

export const firstPlayableLevel = generateLevel({ seed: 42, difficulty: 2 });
```

- [ ] **Step 6: Run all engine tests**

Run: `npm test -- src/game`

Expected: PASS for engine, solver, and generator tests.

- [ ] **Step 7: Commit generator**

```bash
git add src/game/generator.ts src/game/generator.test.ts src/game/fixtures.ts
git commit -m "feat: add solvable shaped level generator"
```

## Task 6: Retro Board Renderer, HUD, Camera, And Input

**Files:**
- Create: `src/ui/camera.ts`
- Create: `src/ui/render.ts`
- Create: `src/ui/input.ts`
- Create: `src/ui/app.ts`
- Modify: `src/main.ts`
- Modify: `src/styles.css`

- [ ] **Step 1: Add camera helper**

Create `src/ui/camera.ts`:

```ts
export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

export function createCamera(): CameraState {
  return { x: 0, y: 0, scale: 1 };
}

export function clampCamera(camera: CameraState): CameraState {
  return {
    x: camera.x,
    y: camera.y,
    scale: Math.min(2.5, Math.max(0.55, camera.scale)),
  };
}

export function zoomAt(camera: CameraState, deltaScale: number, originX: number, originY: number): CameraState {
  const nextScale = Math.min(2.5, Math.max(0.55, camera.scale * deltaScale));
  const ratio = nextScale / camera.scale;
  return {
    scale: nextScale,
    x: originX - (originX - camera.x) * ratio,
    y: originY - (originY - camera.y) * ratio,
  };
}

export function transformFor(camera: CameraState): string {
  return `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`;
}
```

- [ ] **Step 2: Add renderer**

Create `src/ui/render.ts`:

```ts
import { directionColors } from '../game/direction';
import type { GameState, MoveResult, Tile } from '../game/types';
import type { CameraState } from './camera';
import { transformFor } from './camera';

const tileSize = 48;
const gap = 8;

export interface RenderCallbacks {
  onTilePress(tileId: string): void;
  onHintPress(): void;
  onChainAttackPress(): void;
}

export function renderGame(root: HTMLElement, state: GameState, camera: CameraState, callbacks: RenderCallbacks): void {
  root.innerHTML = `
    <section class="game-shell">
      <header class="hud" aria-label="Game status">
        <div class="hud__brand">ARROW TILES</div>
        <div class="hud__hearts" aria-label="Hearts">${renderHearts(state)}</div>
        <div class="hud__meter" aria-label="Streak meter"><span style="width:${(state.streak.meter / state.streak.threshold) * 100}%"></span></div>
        <button class="hud__hint" type="button" data-action="hint" aria-label="Use hint">! ${state.inventory.hints}</button>
        <button class="hud__chain" type="button" data-action="chain" aria-label="Use Chain Attack">CHAIN ${state.inventory.chainAttacks}</button>
      </header>
      <section class="board-stage" aria-label="Puzzle board">
        <div class="board" style="width:${state.level.columns * (tileSize + gap)}px;height:${state.level.rows * (tileSize + gap)}px;transform:${transformFor(camera)}">
          ${renderDots(state)}
          ${state.tiles.map(renderTile).join('')}
          ${renderEvent(state.lastEvent)}
        </div>
      </section>
    </section>
  `;

  root.querySelectorAll<HTMLElement>('[data-tile-id]').forEach((tile) => {
    tile.addEventListener('click', () => callbacks.onTilePress(tile.dataset.tileId ?? ''));
  });
  root.querySelector<HTMLElement>('[data-action="hint"]')?.addEventListener('click', callbacks.onHintPress);
  root.querySelector<HTMLElement>('[data-action="chain"]')?.addEventListener('click', callbacks.onChainAttackPress);
}

function renderHearts(state: GameState): string {
  if (state.hearts === 'infinite') return '♥∞';
  return Array.from({ length: state.maxHearts }, (_, index) => (index < state.hearts ? '♥' : '♡')).join(' ');
}

function renderDots(state: GameState): string {
  const dots: string[] = [];
  for (let row = 0; row < state.level.rows; row += 1) {
    for (let column = 0; column < state.level.columns; column += 1) {
      dots.push(`<span class="dot" style="left:${column * (tileSize + gap) + tileSize / 2}px;top:${row * (tileSize + gap) + tileSize / 2}px"></span>`);
    }
  }
  return dots.join('');
}

function renderTile(tile: Tile): string {
  if (tile.status === 'removed') return '';
  const left = tile.column * (tileSize + gap);
  const top = tile.row * (tileSize + gap);
  const classes = ['tile', `tile--${tile.direction}`, tile.status === 'exiting' ? 'tile--exiting' : '', tile.charged ? 'tile--charged' : ''].join(' ');
  return `<button class="${classes}" data-tile-id="${tile.id}" style="left:${left}px;top:${top}px;--arrow:${directionColors[tile.direction]}"><span>${arrowGlyph(tile.direction)}</span></button>`;
}

function arrowGlyph(direction: Tile['direction']): string {
  return { up: '▲', right: '▶', down: '▼', left: '◀' }[direction];
}

function renderEvent(event: MoveResult | null): string {
  if (!event) return '';
  if (event.kind === 'lucky') return '<div class="event-pop event-pop--lucky">LUCKY!</div>';
  if (event.kind === 'shove-heartbreak' || event.kind === 'bad-collision') return '<div class="event-pop event-pop--break">💔</div>';
  if (event.kind === 'shove-clear') return '<div class="event-pop event-pop--chain">SHOVE!</div>';
  return '';
}
```

- [ ] **Step 3: Add app controller**

Create `src/ui/app.ts`:

```ts
import { createGameState, resolveTileTap } from '../game/engine';
import { firstPlayableLevel } from '../game/fixtures';
import { findBestHint, findCurrentChains } from '../game/solver';
import { createCamera, type CameraState } from './camera';
import { renderGame } from './render';

export function startApp(root: HTMLElement): void {
  const state = createGameState(firstPlayableLevel);
  const camera = createCamera();

  const draw = () => {
    renderGame(root, state, camera, {
      onTilePress(tileId) {
        resolveTileTap(state, tileId);
        draw();
      },
      onHintPress() {
        const hint = findBestHint(state);
        if (hint && state.inventory.hints > 0) {
          state.inventory.hints -= 1;
          state.lastEvent = hint;
          draw();
        }
      },
      onChainAttackPress() {
        if (state.inventory.chainAttacks > 0) {
          state.inventory.chainAttacks -= 1;
          state.lastEvent = findCurrentChains(state)[0] ?? state.lastEvent;
          draw();
        }
      },
    });
    attachPanZoom(root, camera, draw);
  };

  draw();
}

function attachPanZoom(root: HTMLElement, camera: CameraState, draw: () => void): void {
  const stage = root.querySelector<HTMLElement>('.board-stage');
  if (!stage || stage.dataset.inputReady === 'true') return;
  stage.dataset.inputReady = 'true';

  let dragging = false;
  let previous = { x: 0, y: 0 };

  stage.addEventListener('pointerdown', (event) => {
    dragging = true;
    previous = { x: event.clientX, y: event.clientY };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    camera.x += event.clientX - previous.x;
    camera.y += event.clientY - previous.y;
    previous = { x: event.clientX, y: event.clientY };
    draw();
  });

  stage.addEventListener('pointerup', () => {
    dragging = false;
  });

  stage.addEventListener('wheel', (event) => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.08 : 0.92;
    camera.scale = Math.min(2.5, Math.max(0.55, camera.scale * factor));
    draw();
  }, { passive: false });
}
```

- [ ] **Step 4: Replace bootstrap with app controller**

Update `src/main.ts`:

```ts
import './styles.css';
import { startApp } from './ui/app';

const app = document.querySelector<HTMLElement>('#app');

if (!app) {
  throw new Error('Arrow Tiles root element was not found.');
}

startApp(app);
```

- [ ] **Step 5: Add retro board CSS**

Append to `src/styles.css`:

```css
.board {
  position: absolute;
  left: 50%;
  top: 50%;
  transform-origin: 0 0;
  image-rendering: pixelated;
}

.dot {
  position: absolute;
  width: 8px;
  height: 8px;
  margin: -4px 0 0 -4px;
  background: #8a6cff;
  box-shadow: 2px 2px 0 #050713;
}

.tile {
  position: absolute;
  width: 48px;
  height: 48px;
  border: 4px solid #050713;
  background: #f8d987;
  color: var(--arrow);
  box-shadow: inset -4px -4px 0 #b9783f, inset 4px 4px 0 #fff0b8, 4px 4px 0 #050713;
  display: grid;
  place-items: center;
  padding: 0;
}

.tile span {
  font-size: 28px;
  line-height: 1;
  text-shadow: 2px 2px 0 #050713;
}

.tile--charged {
  animation: chargePulse 700ms steps(2, end) infinite;
  box-shadow: inset -4px -4px 0 #b9783f, inset 4px 4px 0 #fff0b8, 0 0 0 5px #ffe66f, 5px 5px 0 #050713;
}

.tile--exiting {
  opacity: 0.35;
  pointer-events: none;
}

.event-pop {
  position: absolute;
  left: 50%;
  top: 42%;
  transform: translate(-50%, -50%);
  z-index: 5;
  padding: 8px 12px;
  border: 4px solid #050713;
  background: #ffe66f;
  color: #12172b;
  box-shadow: 5px 5px 0 #050713;
  text-shadow: none;
}

.event-pop--break {
  background: #ff5d73;
}

.event-pop--chain {
  background: #46d37d;
}

.hud__chain {
  height: 40px;
  border: 3px solid #050713;
  background: #ffe66f;
  color: #061221;
  box-shadow: 3px 3px 0 #050713;
}

@keyframes chargePulse {
  50% {
    filter: brightness(1.35);
  }
}
```

- [ ] **Step 6: Build and run locally**

Run: `npm run build`

Expected: PASS and `dist/` is produced.

Run: `npm run dev`

Expected: Vite serves the game at `http://127.0.0.1:5173/`.

- [ ] **Step 7: Commit playable board**

```bash
git add src/main.ts src/styles.css src/ui/camera.ts src/ui/render.ts src/ui/app.ts
git commit -m "feat: render playable retro arrow board"
```

## Task 7: MP3-Safe Audio Manager

**Files:**
- Create: `src/game/audio.ts`
- Create: `src/game/audio.test.ts`
- Modify: `src/ui/app.ts`

- [ ] **Step 1: Write failing audio tests**

Create `src/game/audio.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import { createAudioManager } from './audio';

describe('audio manager', () => {
  it('does not throw when an MP3 asset is missing', async () => {
    const manager = createAudioManager({ basePath: '/missing/' });

    await expect(manager.play('tileClear')).resolves.toBe(false);
  });

  it('maps known sound ids to MP3 file names', () => {
    const manager = createAudioManager({ basePath: '/assets/audio/' });

    expect(manager.pathFor('badCollision')).toBe('/assets/audio/sfx/bad-collision-clack.mp3');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/game/audio.test.ts`

Expected: FAIL because `createAudioManager` is not implemented.

- [ ] **Step 3: Implement silent MP3 manager**

Create `src/game/audio.ts`:

```ts
export type SoundId =
  | 'tileClear'
  | 'tileSlide'
  | 'badCollision'
  | 'heartBreak'
  | 'luckyReveal'
  | 'shoveClear'
  | 'powerupCollect'
  | 'chainAttack'
  | 'hint'
  | 'levelWin'
  | 'levelLose';

const files: Record<SoundId, string> = {
  tileClear: 'sfx/tile-clear-clink-01.mp3',
  tileSlide: 'sfx/tile-slide.mp3',
  badCollision: 'sfx/bad-collision-clack.mp3',
  heartBreak: 'sfx/heart-break.mp3',
  luckyReveal: 'sfx/lucky-reveal.mp3',
  shoveClear: 'sfx/shove-clear.mp3',
  powerupCollect: 'sfx/powerup-collect.mp3',
  chainAttack: 'sfx/powerup-chain-attack.mp3',
  hint: 'sfx/powerup-hint.mp3',
  levelWin: 'sfx/level-win.mp3',
  levelLose: 'sfx/level-lose.mp3',
};

export interface AudioManager {
  play(id: SoundId): Promise<boolean>;
  pathFor(id: SoundId): string;
}

export function createAudioManager(options: { basePath: string }): AudioManager {
  const basePath = options.basePath.endsWith('/') ? options.basePath : `${options.basePath}/`;

  return {
    pathFor(id) {
      return `${basePath}${files[id]}`;
    },
    async play(id) {
      if (typeof Audio === 'undefined') return false;
      try {
        const audio = new Audio(`${basePath}${files[id]}`);
        audio.volume = 0.75;
        await audio.play();
        return true;
      } catch {
        return false;
      }
    },
  };
}
```

- [ ] **Step 4: Wire audio to move outcomes**

In `src/ui/app.ts`, create the manager and call it after moves:

```ts
import { createAudioManager } from '../game/audio';

const audio = createAudioManager({ basePath: './audio/' });
```

Inside `onTilePress`, after `const result = resolveTileTap(state, tileId);`:

```ts
void audio.play(
  result.kind === 'bad-collision' || result.kind === 'shove-heartbreak'
    ? 'badCollision'
    : result.kind === 'lucky'
      ? 'luckyReveal'
      : result.kind === 'shove-clear'
        ? 'shoveClear'
        : 'tileClear',
);
```

- [ ] **Step 5: Run tests and build**

Run: `npm test -- src/game/audio.test.ts`

Expected: PASS.

Run: `npm run build`

Expected: PASS without audio files present.

- [ ] **Step 6: Commit audio manager**

```bash
git add src/game/audio.ts src/game/audio.test.ts src/ui/app.ts
git commit -m "feat: add silent mp3 audio manager"
```

## Task 8: Browser Verification And Itch Build Check

**Files:**
- Modify: `README.md`
- Modify: `package.json` if build scripts need adjustment after verification.

- [ ] **Step 1: Add run and itch export instructions**

Create `README.md`:

````md
# Arrow Tiles

Arrow Tiles is a retro 8-bit browser puzzle game for clearing shaped boards of directional tiles.

## Local Run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

## Test

```bash
npm test
npm run build
```

## Itch.io Export

```bash
npm run build
```

Upload the contents of `dist/` as an HTML browser game. Audio files are optional during development. MP3 assets can be placed under `public/audio/` using the names in the design spec.
````

- [ ] **Step 2: Run full tests**

Run: `npm test`

Expected: PASS for engine, solver, generator, and audio tests.

- [ ] **Step 3: Run production build**

Run: `npm run build`

Expected: PASS and `dist/index.html` exists.

- [ ] **Step 4: Start local dev server**

Run: `npm run dev`

Expected: Vite serves the app at `http://127.0.0.1:5173/`.

- [ ] **Step 5: Browser smoke test**

Open `http://127.0.0.1:5173/` in the in-app browser.

Verify:

- Board renders nonblank.
- HUD shows hearts, streak meter, hint, and Chain Attack button.
- Tiles use yellow, red, green, and blue directional arrows.
- Clicking a clear tile removes/reserves it.
- Bad collision loses one heart and keeps tile positions intact.
- Dragging pans the board.
- Wheel zoom changes board scale.
- Missing audio files do not show user-facing errors.

- [ ] **Step 6: Commit docs and verification fixes**

```bash
git add README.md package.json src
git commit -m "docs: add run and itch export instructions"
```

## Plan Self-Review

Spec coverage:

- Static Vite browser app: Task 1 and Task 8.
- Testable engine: Tasks 2 through 4.
- Normal clears, bad collisions, Lucky clears, shove clears, shove heartbreak: Tasks 2 and 3.
- Fast follow-up taps via exiting tile reservation: Task 2 base status model, Task 4 solver previews, Task 6 UI behavior.
- Streaks, charged tiles, Heart overflow, Hint, Chain Attack: Task 4 and Task 6.
- Generated shaped levels with solver checks: Task 5.
- Retro 8-bit visual direction: Task 6.
- Pan/zoom desktop and mobile foundation: Task 6.
- MP3-safe missing audio behavior: Task 7.
- Itch.io export: Task 8.

Gaps kept out of this first plan:

- Generated bitmap assets are not produced in this first slice. The first playable uses CSS pixel art and keeps the image-generation guardrail in the design spec.
- High-polish cinematic camera sequencing is represented in move outcomes and CSS/UI hooks first. Fine timing can be tuned after the first playable runs in the browser.
