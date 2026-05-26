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
