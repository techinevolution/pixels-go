import { describe, expect, it } from 'vitest';
import { createGameState } from './engine';
import { basicExitLevel, luckyLevel, shoveClearLevel } from './fixtures';
import { findBestHint, findCurrentChains } from './solver';

describe('solver move ranking', () => {
  it('prefers a current shove clear over weaker moves', () => {
    const state = createGameState(shoveClearLevel);

    expect(findBestHint(state)).toEqual({
      kind: 'shove-clear',
      tileIds: ['push-right', 'shove-right-a', 'shove-right-b'],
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
