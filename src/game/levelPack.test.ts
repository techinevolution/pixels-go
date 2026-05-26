import { describe, expect, it } from 'vitest';
import { createGameState, previewTileTap, resolveTileTap } from './engine';
import { getLevelByIndex, levelPack, solutionPathForLevel } from './levelPack';
import { solveLevel } from './solver';

describe('levelPack', () => {
  const minimumTileCounts = [28, 30, 28, 24, 24, 34, 36, 36, 50, 90];
  const expectedSilhouettes = [
    [
      '..........',
      '..........',
      '...####...',
      '..######..',
      '..######..',
      '..######..',
      '..######..',
      '...###....',
      '..........',
      '..........',
    ],
    [
      '..........',
      '..........',
      '.###..###.',
      '.###..###.',
      '.########.',
      '.###..###.',
      '.###..###.',
      '..........',
      '..........',
      '..........',
    ],
    [
      '..........',
      '....##....',
      '....##....',
      '....##....',
      '.########.',
      '.########.',
      '....##....',
      '....##....',
      '....##....',
      '..........',
    ],
    [
      '..........',
      '..###.###.',
      '.#......#.',
      '.#......#.',
      '.#......#.',
      '.#........',
      '.#......#.',
      '.#......#.',
      '.###.####.',
      '..........',
    ],
    [
      '..........',
      '###.......',
      '.###......',
      '..###.....',
      '...###....',
      '....###...',
      '.....###..',
      '......####',
      '.......###',
      '..........',
    ],
    [
      '..........',
      '....##....',
      '..#######.',
      '..##..##..',
      '.##..#.##.',
      '.##....##.',
      '..##.###..',
      '..######..',
      '....##....',
      '..........',
    ],
    [
      '..........',
      '..........',
      '...####...',
      '..#######.',
      '.########.',
      '.########.',
      '..######..',
      '...####...',
      '..........',
      '..........',
    ],
    [
      '..........',
      '..........',
      '.########.',
      '....##....',
      '.########.',
      '....##....',
      '.########.',
      '....##....',
      '.########.',
      '..........',
    ],
    [
      '..........',
      '...#####..',
      '..#######.',
      '.#######..',
      '.########.',
      '####.#####',
      '#.########',
      '..#####.#.',
      '...####...',
      '..........',
    ],
    [
      '.########.',
      '##########',
      '##########',
      '##########',
      '####..####',
      '####..####',
      '##########',
      '##########',
      '##########',
      '.########.',
    ],
  ];

  it('contains ten stable 10x10 easy levels without power-ups', () => {
    expect(levelPack.filter((level) => level.difficultyLabel === 'Easy')).toHaveLength(10);

    levelPack.slice(0, 10).forEach((level, index) => {
      expect(level.id).toBe(`level-${String(index + 1).padStart(2, '0')}`);
      expect(level.rows).toBe(10);
      expect(level.columns).toBe(10);
      expect(level.tiles.length).toBeGreaterThanOrEqual(minimumTileCounts[index]);
      expect(level.tiles.every((tile) => tile.paletteColor)).toBe(true);
      expect(level.difficultyLabel).toBe('Easy');
      expect(level.powerUps).toBe(false);
    });
  });

  it('adds medium levels with larger boards and playable power-up inventory', () => {
    const mediumLevels = levelPack.filter((level) => level.difficultyLabel === 'Medium');

    expect(mediumLevels).toHaveLength(5);
    mediumLevels.forEach((level, index) => {
      expect(level.id).toBe(`medium-${String(index + 1).padStart(2, '0')}`);
      expect(level.rows).toBe(14);
      expect(level.columns).toBe(14);
      expect(level.tiles.length).toBeGreaterThanOrEqual(70);
      expect(level.powerUps).toBe(true);
      expect(level.startingInventory?.hints).toBe(1);
    });
  });

  it('keeps the planned silhouettes visually distinct', () => {
    expect(levelPack.slice(0, 10).map(silhouetteFor)).toEqual(expectedSilhouettes);
  });

  it('returns a bounded level by index', () => {
    expect(getLevelByIndex(-1).id).toBe('level-01');
    expect(getLevelByIndex(0).id).toBe('level-01');
    expect(getLevelByIndex(9).id).toBe('level-10');
    expect(getLevelByIndex(100).id).toBe('medium-05');
  });

  it('keeps every level solvable without requiring power-ups', () => {
    const results = levelPack.map((level) => solveLevel(level));

    expect(results.every((result) => result.solved)).toBe(true);
  });

  it('exposes a serializable non-mutating solution path for every level', () => {
    for (const level of levelPack) {
      const before = JSON.stringify(level);
      const path = solutionPathForLevel(level);
      const state = createGameState(level);

      expect(path.length, level.id).toBeGreaterThan(0);
      expect(path.every((move) => ['clear', 'lucky', 'shove-clear'].includes(move.kind)), level.id).toBe(true);
      expect(JSON.parse(JSON.stringify(path))).toEqual(path);

      for (const move of path) {
        expect(move.tileIds.length).toBeGreaterThan(0);
        expect(resolveTileTap(state, move.tileIds[0]).kind).toBe(move.kind);
      }

      expect(
        state.tiles.filter((tile) => tile.status === 'active').map((tile) => tile.id),
        level.id,
      ).toEqual([]);
      expect(JSON.stringify(level)).toBe(before);
    }
  });

  it('lets every medium level charge at least one power-up during its solution path', () => {
    const mediumLevels = levelPack.filter((level) => level.difficultyLabel === 'Medium');

    for (const level of mediumLevels) {
      const state = createGameState(level);
      const solution = solveLevel(level);
      let charged = false;

      for (const move of solution.path) {
        resolveTileTap(state, move.tileIds[0]);
        if (state.tiles.some((tile) => tile.charged || tile.pendingPowerUp)) {
          charged = true;
          break;
        }
      }

      expect(charged).toBe(true);
    }
  });

  it('includes useful clears and shove clears on every level, with heartbreak mistakes across the pack', () => {
    let mistakeCount = 0;

    for (const level of levelPack) {
      const state = createGameState(level);
      const moveKinds = state.tiles.map((tile) => previewTileTap(state, tile.id).kind);

      expect(moveKinds).toContain('clear');
      expect(moveKinds).toContain('shove-clear');
      if (moveKinds.some((kind) => kind === 'bad-collision' || kind === 'shove-heartbreak')) mistakeCount += 1;
    }

    expect(mistakeCount).toBeGreaterThanOrEqual(5);
  });

  it('keeps power-up charging out of the easy starter pack', () => {
    const chargeableLevels = levelPack.slice(0, 10).filter((level) => {
      const state = createGameState(level);
      const solution = solveLevel(level);

      for (const move of solution.path) {
        resolveTileTap(state, move.tileIds[0]);
        if (state.tiles.some((tile) => tile.charged)) return true;
      }

      return state.tiles.some((tile) => tile.charged);
    });

    expect(chargeableLevels).toHaveLength(0);
  });
});

function silhouetteFor(level: (typeof levelPack)[number]): string[] {
  return Array.from({ length: level.rows }, (_, row) =>
    Array.from({ length: level.columns }, (_, column) =>
      level.tiles.some((tile) => tile.row === row && tile.column === column) ? '#' : '.',
    ).join(''),
  );
}
