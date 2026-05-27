import { describe, expect, it } from 'vitest';
import { createGameState } from './engine';
import { basicExitLevel, firstPlayableLevel, luckyLevel, shoveClearLevel } from './fixtures';
import { findBestHint, findCurrentChains, solveLevel } from './solver';
import type { LevelDefinition } from './types';

describe('solver move ranking', () => {
  it('prefers a current shove clear over weaker moves', () => {
    const state = createGameState(shoveClearLevel);

    expect(findBestHint(state)).toEqual({
      kind: 'shove-clear',
      tileIds: ['push-right', 'shove-right-a', 'shove-right-b'],
    });
  });

  it('prefers the largest current shove clear for hints', () => {
    const level: LevelDefinition = {
      id: 'largest-shove-hint',
      title: 'Largest Shove Hint',
      rows: 3,
      columns: 8,
      hearts: 3,
      tiles: [
        { id: 'small-push', row: 0, column: 0, direction: 'right' },
        { id: 'small-shove', row: 0, column: 1, direction: 'right' },
        { id: 'large-push', row: 1, column: 0, direction: 'right' },
        { id: 'large-shove-a', row: 1, column: 1, direction: 'right' },
        { id: 'large-shove-b', row: 1, column: 2, direction: 'right' },
      ],
    };

    expect(findBestHint(createGameState(level))).toEqual({
      kind: 'shove-clear',
      tileIds: ['large-push', 'large-shove-a', 'large-shove-b'],
    });
  });

  it('uses a Lucky clear when no shove clear is available', () => {
    const state = createGameState(luckyLevel);

    expect(findBestHint(state)).toEqual({ kind: 'lucky', tileIds: ['lucky-right', 'lucky-up'] });
  });

  it('uses a normal clear when it is the best useful move', () => {
    const state = createGameState(basicExitLevel);

    expect(findBestHint(state)).toEqual({ kind: 'clear', tileIds: ['solo-right'] });
  });

  it('returns current shove-clear chains with at least two escaping tiles', () => {
    const state = createGameState(shoveClearLevel);

    expect(findCurrentChains(state)).toEqual([
      { kind: 'shove-clear', tileIds: ['push-right', 'shove-right-a', 'shove-right-b'] },
    ]);
  });
});

describe('solver completion', () => {
  it('keeps the first playable board large enough for power-up testing and fully solvable', () => {
    const result = solveLevel(firstPlayableLevel);

    expect(firstPlayableLevel.tiles.length).toBeGreaterThanOrEqual(10);
    expect(result.solved).toBe(true);
  });

  it('reports the full solution path for a solvable level', () => {
    const result = solveLevel(shoveClearLevel);

    expect(result.solved).toBe(true);
    expect(result.path).toEqual([
      { kind: 'shove-clear', tileIds: ['push-right', 'shove-right-a', 'shove-right-b'] },
    ]);
    expect(result.remainingTileIds).toEqual([]);
  });

  it('does not treat a single opening move as whole-board solvability', () => {
    const firstMoveOnlyLevel: LevelDefinition = {
      id: 'first-move-only',
      title: 'First Move Only',
      rows: 3,
      columns: 3,
      hearts: 3,
      tiles: [
        { id: 'starter', row: 0, column: 0, direction: 'up' },
        { id: 'left-lock', row: 1, column: 1, direction: 'right' },
        { id: 'right-lock', row: 1, column: 2, direction: 'left' },
      ],
    };

    expect(findBestHint(createGameState(firstMoveOnlyLevel))).toEqual({
      kind: 'clear',
      tileIds: ['starter'],
    });

    expect(solveLevel(firstMoveOnlyLevel)).toEqual({
      solved: false,
      path: [{ kind: 'clear', tileIds: ['starter'] }],
      solutionPath: [{ kind: 'clear', tileIds: ['starter'] }],
      remainingTileIds: ['left-lock', 'right-lock'],
    });
  });
});
