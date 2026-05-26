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
