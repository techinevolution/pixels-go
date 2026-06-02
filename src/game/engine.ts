import { directionVector, isInsideBoard } from './direction';
import type { BoardPoint, CollectedReward, GameState, LevelDefinition, MoveResult, ScoreEvent, Tile } from './types';

const scorePerTile = 50;

export function createGameState(level: LevelDefinition): GameState {
  const maxHearts = level.hearts === 'infinite' ? 3 : level.hearts;
  const startingInventory = level.startingInventory ?? {};

  return {
    level,
    hearts: level.hearts,
    maxHearts,
    score: 0,
    streak: { count: 0, meter: 0, threshold: 25 },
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
    const result = withScore(state, { kind: 'clear', tileIds: [tile.id] });
    const rewards = clearTiles(state, [tile.id]);
    return remember(state, withRewards(result, rewards));
  }

  const shove = findShoveResult(state, tile);
  if (shove) {
    if (shove.kind === 'shove-clear') {
      const result = withScore(state, shove);
      const rewards = clearTiles(state, shove.tileIds, { groupedExit: true });
      return remember(state, withRewards(result, rewards));
    }

    loseHeart(state);
    resetStreak(state);
    return remember(state, shove);
  }

  if (canLuckyClear(state, tile, hit)) {
    const tileIds = [tile.id, hit.id];
    const result = withScore(state, { kind: 'lucky', tileIds });
    const rewards = clearTiles(state, tileIds);
    return remember(state, withRewards(result, rewards));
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
):
  | { kind: 'shove-clear'; tileIds: string[]; bonusTileIds?: string[] }
  | { kind: 'shove-heartbreak'; tileIds: string[]; hitTileId: string }
  | null {
  const vector = directionVector(source.direction);
  const line = [source];
  let point = { row: source.row + vector.row, column: source.column + vector.column };

  while (isInsideBoard(point, state.level.rows, state.level.columns)) {
    const tile = activeTileAt(state, point);
    if (tile) {
      if (tile.direction !== source.direction) {
        if (line.length < 2) return null;

        const bonusTileIds = findShoveThroughBonusTileIds(state, source, line, point);
        if (bonusTileIds.length > 0) {
          return {
            kind: 'shove-clear',
            tileIds: [...line.map((lineTile) => lineTile.id), ...bonusTileIds],
            bonusTileIds,
          };
        }

        return { kind: 'shove-heartbreak', tileIds: line.map((lineTile) => lineTile.id), hitTileId: tile.id };
      }

      line.push(tile);
    }
    point = { row: point.row + vector.row, column: point.column + vector.column };
  }

  if (line.length < 2) return null;

  return { kind: 'shove-clear', tileIds: line.map((tile) => tile.id) };
}

function findShoveThroughBonusTileIds(state: GameState, source: Tile, line: Tile[], startPoint: BoardPoint): string[] {
  const vector = directionVector(source.direction);
  const bonusTiles: Tile[] = [];
  let point = { ...startPoint };

  while (isInsideBoard(point, state.level.rows, state.level.columns)) {
    const tile = activeTileAt(state, point);
    if (tile) {
      if (tile.direction === source.direction) return [];
      if (bonusTiles.length >= line.length) return [];
      bonusTiles.push(tile);
    }

    point = { row: point.row + vector.row, column: point.column + vector.column };
  }

  if (bonusTiles.length === 0) return [];

  const ignoredTileIds = [...line.map((tile) => tile.id), ...bonusTiles.map((tile) => tile.id)];
  const allBonusTilesCanExit = bonusTiles.every(
    (tile) =>
      tile.direction !== oppositeDirection(source.direction) &&
      findFirstBlockingTileIgnoring(state, tile, ignoredTileIds) === undefined,
  );

  return allBonusTilesCanExit ? bonusTiles.map((tile) => tile.id) : [];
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

function clearTiles(state: GameState, tileIds: string[], options: { groupedExit?: boolean } = {}): CollectedReward[] {
  const rewards = collectChargedRewards(state, tileIds);
  markExiting(state, tileIds, options);
  incrementStreak(state, tileIds.length);
  return rewards;
}

function collectChargedRewards(state: GameState, tileIds: string[]): CollectedReward[] {
  const rewards: CollectedReward[] = [];

  for (const tile of state.tiles) {
    if (!tileIds.includes(tile.id)) continue;

    const reward = collectChargedReward(state, tile);
    if (reward) rewards.push(reward);
  }

  return rewards;
}

function collectChargedReward(state: GameState, tile: Tile): CollectedReward | null {
  if (!tile.charged || !tile.pendingPowerUp) return null;

  const powerUp = tile.pendingPowerUp;
  let grantedPowerUp = powerUp;

  if (powerUp === 'heart') {
    if (state.hearts === 'infinite' || state.hearts >= state.maxHearts) {
      state.inventory.hints += 1;
      grantedPowerUp = 'hint';
    } else {
      state.hearts += 1;
    }
  } else if (powerUp === 'hint') {
    state.inventory.hints += 1;
  } else {
    state.inventory.chainAttacks += 1;
  }

  tile.charged = false;
  delete tile.pendingPowerUp;

  return { tileId: tile.id, powerUp, grantedPowerUp };
}

function incrementStreak(state: GameState, clearedTiles: number): void {
  state.streak.count += clearedTiles;
  if (state.level.powerUps === false) return;

  state.streak.meter = Math.min(state.streak.threshold, state.streak.meter + clearedTiles);
  chargeNextEligibleTile(state);
}

function resetStreak(state: GameState): void {
  state.streak.count = 0;
}

function loseHeart(state: GameState): void {
  if (state.hearts === 'infinite') return;
  state.hearts = Math.max(0, state.hearts - 1);
}

function chargeNextEligibleTile(state: GameState): void {
  if (state.level.powerUps === false) return;
  if (state.streak.meter < state.streak.threshold) return;

  const eligibleTiles = state.tiles.filter((tile) => tile.status === 'active' && !tile.charged);
  const collectableTiles = eligibleTiles.filter((tile) => canCollectThroughUsefulMove(state, tile));
  const targetPool = collectableTiles.length > 0 ? collectableTiles : eligibleTiles;
  const target = targetPool[randomEligibleTileIndex(state, targetPool)];
  if (!target) return;

  target.charged = true;
  target.pendingPowerUp = nextChargedReward(state);
  state.streak.meter = 0;
}

function canCollectThroughUsefulMove(state: GameState, tile: Tile): boolean {
  const hit = findFirstBlockingTile(state, tile);
  if (!hit) return true;

  const shove = findShoveResult(state, tile);
  if (shove?.kind === 'shove-clear') return true;

  return canLuckyClear(state, tile, hit);
}

function randomEligibleTileIndex(state: GameState, candidates: Tile[]): number {
  if (candidates.length <= 1) return 0;

  const seedText = `${state.level.id}:${state.streak.count}:${candidates
    .map((tile) => tile.id)
    .join('|')}`;
  let hash = 0;
  for (let index = 0; index < seedText.length; index += 1) {
    hash = (hash * 31 + seedText.charCodeAt(index)) >>> 0;
  }

  return 1 + (hash % (candidates.length - 1));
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
    score: state.score,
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

  if (result.kind === 'shove-clear') {
    return {
      ...result,
      tileIds: [...result.tileIds],
      bonusTileIds: result.bonusTileIds ? [...result.bonusTileIds] : undefined,
      rewards: result.rewards?.map((reward) => ({ ...reward })),
      score: result.score ? { ...result.score, exitTileIds: [...result.score.exitTileIds] } : undefined,
    };
  }

  const cloned = {
    ...result,
    tileIds: [...result.tileIds],
    rewards: result.rewards?.map((reward) => ({ ...reward })),
    score: result.score ? { ...result.score, exitTileIds: [...result.score.exitTileIds] } : undefined,
  };

  return cloned;
}

function remember<T extends MoveResult>(state: GameState, result: T): T {
  state.lastEvent = result;
  return result;
}

function withRewards<T extends Extract<MoveResult, { tileIds: string[] }>>(result: T, rewards: CollectedReward[]): T {
  if (rewards.length === 0) return result;

  return { ...result, rewards };
}

function withScore<T extends Extract<MoveResult, { tileIds: string[] }>>(state: GameState, result: T): T {
  const score = scoreForMove(result, streakMultiplier(state));
  state.score += score.points;
  return { ...result, score };
}

function scoreForMove(result: Extract<MoveResult, { tileIds: string[] }>, multiplier: number): ScoreEvent {
  const basePoints = result.tileIds.length * scorePerTile;
  const applyMultiplier = (points: number) => points * multiplier;
  const labelWithMultiplier = (label: string, points: number) =>
    multiplier > 1 ? `${label} ${multiplier}x +${points}` : `${label} +${points}`;

  if (result.kind === 'lucky') {
    const points = applyMultiplier(basePoints + scorePerTile);
    return { points, label: labelWithMultiplier('BONUS!!', points), bold: true, exitTileIds: [...result.tileIds], multiplier };
  }

  if (result.kind === 'shove-clear' && result.bonusTileIds && result.bonusTileIds.length > 0) {
    const shovedTileCount = result.tileIds.length - result.bonusTileIds.length;
    const points = applyMultiplier(basePoints + shoveClearBonus(shovedTileCount) + result.bonusTileIds.length * 75);
    return {
      points,
      label: labelWithMultiplier(`COMBO x${result.bonusTileIds.length}`, points),
      bold: true,
      exitTileIds: [...result.tileIds],
      multiplier,
    };
  }

  if (result.kind === 'shove-clear' && result.tileIds.length >= 5) {
    const points = applyMultiplier(basePoints + shoveClearBonus(result.tileIds.length));
    return { points, label: labelWithMultiplier(`${result.tileIds.length}ER!`, points), bold: true, exitTileIds: [...result.tileIds], multiplier };
  }

  if (result.kind === 'shove-clear') {
    const bonus = shoveClearBonus(result.tileIds.length);
    const points = applyMultiplier(basePoints + bonus);
    const label = bonus > 0 ? labelWithMultiplier('SHOVE', points) : `${multiplier > 1 ? `${multiplier}x ` : ''}+${points}`;
    return { points, label, bold: bonus > 0 || multiplier > 1, exitTileIds: [...result.tileIds], multiplier };
  }

  const points = applyMultiplier(basePoints);
  return { points, label: `${multiplier > 1 ? `${multiplier}x ` : ''}+${points}`, bold: multiplier > 1, exitTileIds: [...result.tileIds], multiplier };
}

function shoveClearBonus(tileCount: number): number {
  if (tileCount < 3) return 0;
  if (tileCount === 3) return 25;
  if (tileCount === 4) return 50;
  return 100 + Math.max(0, tileCount - 5) * 50;
}

function streakMultiplier(state: GameState): number {
  if (state.streak.threshold <= 0 || state.streak.count < state.streak.threshold) return 1;

  const tier = Math.floor(state.streak.count / state.streak.threshold);
  if (tier >= 4) return 8;
  if (tier >= 3) return 6;
  if (tier >= 2) return 4;
  return 2;
}
