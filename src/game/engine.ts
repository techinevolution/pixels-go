import { directionVector, isInsideBoard } from './direction';
import type { BoardPoint, GameState, LevelDefinition, MoveResult, Tile } from './types';

export function createGameState(level: LevelDefinition): GameState {
  const maxHearts = level.hearts === 'infinite' ? 3 : level.hearts;
  const startingInventory = level.startingInventory ?? {};

  return {
    level,
    hearts: level.hearts,
    maxHearts,
    streak: { count: 0, meter: 0, threshold: 5 },
    inventory: { hints: startingInventory.hints ?? 0, chainAttacks: startingInventory.chainAttacks ?? 0 },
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
    clearTiles(state, [tile.id]);
    return remember(state, { kind: 'clear', tileIds: [tile.id] });
  }

  const shove = findShoveResult(state, tile);
  if (shove) {
    if (shove.kind === 'shove-clear') {
      clearTiles(state, shove.tileIds, { groupedExit: true });
      return remember(state, shove);
    }

    loseHeart(state);
    resetStreak(state);
    return remember(state, shove);
  }

  if (canLuckyClear(state, tile, hit)) {
    const tileIds = [tile.id, hit.id];
    clearTiles(state, tileIds);
    return remember(state, { kind: 'lucky', tileIds });
  }

  loseHeart(state);
  resetStreak(state);
  return remember(state, { kind: 'bad-collision', tileIds: [tile.id], hitTileId: hit.id });
}

export function previewTileTap(state: GameState, tileId: string): MoveResult {
  return resolveTileTap(cloneGameState(state), tileId);
}

export function resolveChainAttackMiss(state: GameState, point: { x: number; y: number }): MoveResult {
  loseHeart(state);
  resetStreak(state);
  return remember(state, { kind: 'chain-miss', point });
}

export function activeTileAt(state: GameState, point: BoardPoint): Tile | undefined {
  return activeTileAtIgnoring(state, point);
}

export function findFirstBlockingTile(state: GameState, tile: Tile): Tile | undefined {
  return findFirstBlockingTileIgnoring(state, tile, []);
}

function findShoveResult(
  state: GameState,
  source: Tile,
): { kind: 'shove-clear'; tileIds: string[] } | { kind: 'shove-heartbreak'; tileIds: string[]; hitTileId: string } | null {
  const vector = directionVector(source.direction);
  const line = [source];
  let point = { row: source.row + vector.row, column: source.column + vector.column };

  while (isInsideBoard(point, state.level.rows, state.level.columns)) {
    const tile = activeTileAt(state, point);
    if (tile) {
      if (tile.direction !== source.direction) {
        return line.length > 1
          ? { kind: 'shove-heartbreak', tileIds: line.map((lineTile) => lineTile.id), hitTileId: tile.id }
          : null;
      }

      line.push(tile);
    }
    point = { row: point.row + vector.row, column: point.column + vector.column };
  }

  if (line.length < 2) return null;

  return { kind: 'shove-clear', tileIds: line.map((tile) => tile.id) };
}

function canLuckyClear(state: GameState, source: Tile, hit: Tile): boolean {
  return (
    hit.direction !== source.direction &&
    hit.direction !== oppositeDirection(source.direction) &&
    findFirstBlockingTileIgnoring(state, source, [hit.id]) === undefined &&
    findFirstBlockingTileIgnoring(state, hit, [source.id]) === undefined
  );
}

function oppositeDirection(direction: Tile['direction']): Tile['direction'] {
  if (direction === 'up') return 'down';
  if (direction === 'right') return 'left';
  if (direction === 'down') return 'up';
  return 'right';
}

function activeTileAtIgnoring(state: GameState, point: BoardPoint, ignoredTileIds: string[] = []): Tile | undefined {
  return state.tiles.find(
    (tile) =>
      tile.status === 'active' &&
      tile.row === point.row &&
      tile.column === point.column &&
      !ignoredTileIds.includes(tile.id),
  );
}

function findFirstBlockingTileIgnoring(state: GameState, tile: Tile, ignoredTileIds: string[]): Tile | undefined {
  const vector = directionVector(tile.direction);
  let point = { row: tile.row + vector.row, column: tile.column + vector.column };

  while (isInsideBoard(point, state.level.rows, state.level.columns)) {
    const blocker = activeTileAtIgnoring(state, point, ignoredTileIds);
    if (blocker) return blocker;
    point = { row: point.row + vector.row, column: point.column + vector.column };
  }

  return undefined;
}

export function markExiting(state: GameState, tileIds: string[], options: { groupedExit?: boolean } = {}): void {
  const exitGroupId = options.groupedExit ? `${tileIds.join(':')}:${Date.now()}` : undefined;

  for (const tile of state.tiles) {
    if (tileIds.includes(tile.id) && tile.status === 'active') {
      tile.status = 'exiting';
      tile.exitStartedAt = Date.now();
      if (exitGroupId) tile.exitGroupId = exitGroupId;
    }
  }
}

function clearTiles(state: GameState, tileIds: string[], options: { groupedExit?: boolean } = {}): void {
  collectChargedRewards(state, tileIds);
  markExiting(state, tileIds, options);
  incrementStreak(state, tileIds.length);
}

function collectChargedRewards(state: GameState, tileIds: string[]): void {
  for (const tile of state.tiles) {
    if (tileIds.includes(tile.id)) collectChargedReward(state, tile);
  }
}

function collectChargedReward(state: GameState, tile: Tile): void {
  if (!tile.charged || !tile.pendingPowerUp) return;

  if (tile.pendingPowerUp === 'heart') {
    if (state.hearts === 'infinite' || state.hearts >= state.maxHearts) {
      state.inventory.hints += 1;
    } else {
      state.hearts += 1;
    }
  } else if (tile.pendingPowerUp === 'hint') {
    state.inventory.hints += 1;
  } else {
    state.inventory.chainAttacks += 1;
  }

  tile.charged = false;
  delete tile.pendingPowerUp;
}

function incrementStreak(state: GameState, clearedTiles: number): void {
  state.streak.count += clearedTiles;
  if (state.level.powerUps === false) return;

  state.streak.meter = Math.min(state.streak.threshold, state.streak.meter + clearedTiles);
  chargeNextEligibleTile(state);
}

function resetStreak(state: GameState): void {
  state.streak.count = 0;
  state.streak.meter = 0;
}

function loseHeart(state: GameState): void {
  if (state.hearts === 'infinite') return;
  state.hearts = Math.max(0, state.hearts - 1);
}

function chargeNextEligibleTile(state: GameState): void {
  if (state.level.powerUps === false) return;
  if (state.streak.meter < state.streak.threshold) return;

  const target = state.tiles.find((tile) => tile.status === 'active' && !tile.charged);
  if (!target) return;

  target.charged = true;
  target.pendingPowerUp = nextChargedReward(state);
  state.streak.meter = 0;
}

function nextChargedReward(state: GameState): Tile['pendingPowerUp'] {
  const rewardCycle: Array<NonNullable<Tile['pendingPowerUp']>> = ['heart', 'hint', 'chainAttack'];
  const earnedCharges = Math.max(0, Math.floor(state.streak.count / state.streak.threshold) - 1);

  return rewardCycle[earnedCharges % rewardCycle.length];
}

function cloneGameState(state: GameState): GameState {
  return {
    level: {
      ...state.level,
      tiles: state.level.tiles.map((tile) => ({ ...tile })),
    },
    hearts: state.hearts,
    maxHearts: state.maxHearts,
    streak: { ...state.streak },
    inventory: { ...state.inventory },
    tiles: state.tiles.map((tile) => ({ ...tile })),
    lastEvent: state.lastEvent ? cloneMoveResult(state.lastEvent) : null,
  };
}

function cloneMoveResult(result: MoveResult): MoveResult {
  if (result.kind === 'ignored') return { ...result };
  if (result.kind === 'bad-collision' || result.kind === 'shove-heartbreak') {
    return { ...result, tileIds: [...result.tileIds] };
  }
  if (result.kind === 'chain-miss') return { ...result, point: { ...result.point } };
  return { ...result, tileIds: [...result.tileIds] };
}

function remember<T extends MoveResult>(state: GameState, result: T): T {
  state.lastEvent = result;
  return result;
}
