import { describe, expect, it } from 'vitest';
import { createGameState } from './engine';
import { generateLevel } from './generator';
import { findBestHint, solutionPathForLevel, solveLevel } from './solver';

describe('level generator', () => {
  it('creates a non-square shaped level with an available first move', () => {
    const level = generateLevel({ seed: 7, difficulty: 1 });
    const occupied = new Set(level.tiles.map((tile) => `${tile.row},${tile.column}`));

    expect(level.rows).toBeLessThanOrEqual(6);
    expect(level.tiles.length).toBeGreaterThanOrEqual(6);
    expect(occupied.size).toBe(level.tiles.length);
    expect(level.tiles.length).toBeLessThan(level.rows * level.columns);
    expect(findBestHint(createGameState(level))).not.toBeNull();
    expect(solveLevel(level).solved).toBe(true);
  });

  it('increases tile count and board size with difficulty', () => {
    const easy = generateLevel({ seed: 11, difficulty: 1 });
    const hard = generateLevel({ seed: 11, difficulty: 4 });

    expect(hard.rows * hard.columns).toBeGreaterThan(easy.rows * easy.columns);
    expect(hard.tiles.length).toBeGreaterThan(easy.tiles.length);
  });

  it('creates fully solvable levels across seed and difficulty ranges', () => {
    for (let difficulty = 1; difficulty <= 4; difficulty += 1) {
      for (let seed = 1; seed <= 20; seed += 1) {
        const level = generateLevel({ seed, difficulty });
        const result = solveLevel(level);
        const solutionPath = solutionPathForLevel(level);

        expect(result.solved, `seed ${seed} difficulty ${difficulty}`).toBe(true);
        expect(solutionPath.length, `seed ${seed} difficulty ${difficulty}`).toBeGreaterThan(0);
        expect(result.remainingTileIds, `seed ${seed} difficulty ${difficulty}`).toEqual([]);
        expect(
          result.path.flatMap((move) => move.tileIds).sort(),
          `seed ${seed} difficulty ${difficulty}`,
        ).toEqual(level.tiles.map((tile) => tile.id).sort());
        expect(level.tiles.length).toBeLessThan(level.rows * level.columns);
      }
    }
  });
});
