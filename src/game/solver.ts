import { createGameState, previewTileTap, resolveTileTap } from './engine';
import type { GameState, LevelDefinition, MoveResult, SolutionPathMove, Tile } from './types';

export type UsefulMove = Extract<MoveResult, { kind: 'clear' | 'lucky' | 'shove-clear' }>;

export interface SolveResult {
  solved: boolean;
  path: UsefulMove[];
  solutionPath: SolutionPathMove[];
  remainingTileIds: string[];
}

export function findBestHint(state: GameState): UsefulMove | null {
  const moves = findUsefulMoves(state);
  return highestScoringMove(moves) ?? null;
}

export function findCurrentChains(state: GameState): UsefulMove[] {
  const shoveClears = findUsefulMoves(state).filter(
    (move): move is Extract<UsefulMove, { kind: 'shove-clear' }> =>
      move.kind === 'shove-clear' && move.tileIds.length >= 2,
  );

  return shoveClears.filter(
    (move) =>
      !shoveClears.some(
        (candidate) =>
          candidate !== move &&
          candidate.tileIds.length > move.tileIds.length &&
          move.tileIds.every((tileId) => candidate.tileIds.includes(tileId)),
      ),
  );
}

export function solveLevel(level: LevelDefinition): SolveResult {
  return solveState(createGameState(level));
}

export function solutionPathForLevel(level: LevelDefinition): SolutionPathMove[] {
  return solveLevel(level).solutionPath;
}

export function solveState(state: GameState): SolveResult {
  const workingState = cloneGameState(state);
  const path: UsefulMove[] = [];

  while (true) {
    const move = findBestHint(workingState);
    if (!move) break;

    path.push(move);
    resolveTileTap(workingState, move.tileIds[0]);
  }

  const remainingTileIds = activeTileIds(workingState);

  return {
    solved: remainingTileIds.length === 0,
    path,
    solutionPath: path.map(toSolutionPathMove),
    remainingTileIds,
  };
}

function toSolutionPathMove(move: UsefulMove): SolutionPathMove {
  return {
    kind: move.kind,
    tileIds: [...move.tileIds],
  };
}

function findUsefulMoves(state: GameState): UsefulMove[] {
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

function highestScoringMove<T extends UsefulMove>(moves: T[]): T | undefined {
  return moves.reduce<T | undefined>((best, move) => {
    if (!best) return move;
    const movePoints = move.score?.points ?? 0;
    const bestPoints = best.score?.points ?? 0;
    if (movePoints !== bestPoints) return movePoints > bestPoints ? move : best;

    const moveBoldValue = move.score?.bold ? 1 : 0;
    const bestBoldValue = best.score?.bold ? 1 : 0;
    if (moveBoldValue !== bestBoldValue) return moveBoldValue > bestBoldValue ? move : best;

    return move.tileIds.length > best.tileIds.length ? move : best;
  }, undefined);
}

function activeTileIds(state: GameState): string[] {
  return state.tiles.filter((tile) => tile.status === 'active').map((tile) => tile.id);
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
    tiles: state.tiles.map(cloneTile),
    lastEvent: state.lastEvent ? cloneMoveResult(state.lastEvent) : null,
  };
}

function cloneTile(tile: Tile): Tile {
  return { ...tile };
}

function cloneMoveResult(result: MoveResult): MoveResult {
  if (result.kind === 'ignored') return { ...result };
  if (result.kind === 'bad-collision' || result.kind === 'shove-heartbreak') {
    return { ...result, tileIds: [...result.tileIds] };
  }
  if (result.kind === 'chain-miss') return { ...result, point: { ...result.point } };
  return {
    ...result,
    tileIds: [...result.tileIds],
    rewards: result.rewards?.map((reward) => ({ ...reward })),
  };
}
