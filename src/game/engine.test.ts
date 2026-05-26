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
