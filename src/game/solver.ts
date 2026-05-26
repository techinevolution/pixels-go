import { previewTileTap } from './engine';
import type { GameState, MoveResult } from './types';

export type UsefulMove = Extract<MoveResult, { kind: 'clear' | 'lucky' | 'shove-clear' }>;

export function findBestHint(state: GameState): UsefulMove | null {
  const moves = findUsefulMoves(state);

  return (
    moves.find((move) => move.kind === 'shove-clear') ??
    moves.find((move) => move.kind === 'lucky') ??
    moves.find((move) => move.kind === 'clear') ??
    null
  );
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
