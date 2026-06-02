import { describe, expect, it } from 'vitest';
import { createGameState, previewTileTap, resolveTileTap } from './engine';
import { getLevelByIndex, levelBuilderPatterns, levelPack, solutionPathForLevel } from './levelPack';
import { solveLevel } from './solver';

describe('levelPack', () => {
  const minimumTileCounts = [80, 84, 82, 76, 74, 72, 64, 58, 120, 118];
  const expectedSilhouettes = [
    [
      '................',
      '................',
      '.....######.....',
      '...##########...',
      '..############..',
      '..############..',
      '.##############.',
      '.##############.',
      '.##############.',
      '.##############.',
      '..############..',
      '..############..',
      '...##########...',
      '.....######.....',
      '................',
      '................',
    ],
    [
      '................',
      '................',
      '....####........',
      '..########......',
      '.###########....',
      '.############...',
      '.#############..',
      '.##############.',
      '.##############.',
      '.#############..',
      '.###########....',
      '..########......',
      '...######.......',
      '.....###........',
      '................',
      '................',
    ],
    [
      '................',
      '................',
      '....########....',
      '..############..',
      '.##############.',
      '################',
      '################',
      '..############..',
      '....########....',
      '.......##.......',
      '.......##.......',
      '.......##.......',
      '.......##.......',
      '......####......',
      '................',
      '................',
    ],
    [
      '................',
      '................',
      '....########....',
      '...##########...',
      '...##########...',
      '...##########...',
      '...##########...',
      '...##########...',
      '....########....',
      '.....######.....',
      '......####...##.',
      '......####..###.',
      '......####..###.',
      '...........###..',
      '................',
      '................',
    ],
    [
      '................',
      '..#####...#####.',
      '.######...######',
      '.######...######',
      '.######...######',
      '.#####.....#####',
      '..####.....####.',
      '...##.......##..',
      '..####.....####.',
      '.#####.....#####',
      '.#####.....#####',
      '.#####.....#####',
      '..####.....####.',
      '...##.......##..',
      '................',
      '................',
    ],
    [
      '................',
      '................',
      '................',
      '..#####...#####.',
      '.#######.#######',
      '################',
      '################',
      '.#######.#######',
      '..#####...#####.',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    [
      '................',
      '................',
      '.....######.....',
      '....########....',
      '...##########...',
      '...##########...',
      '...##########...',
      '...##########...',
      '...##########...',
      '...##########...',
      '....########....',
      '.....######.....',
      '.......##.......',
      '.......##.......',
      '.......##.......',
      '................',
    ],
    [
      '.......##.......',
      '......####......',
      '.....######.....',
      '.....######.....',
      '....########....',
      '....########....',
      '....########....',
      '.....######.....',
      '.....######.....',
      '.....######.....',
      '.....######.....',
      '......####......',
      '......####......',
      '.......##.......',
      '................',
      '................',
    ],
    [
      '................',
      '..###.....###...',
      '.#####...#####..',
      '.#####...#####..',
      '.#############..',
      '..###########...',
      '..###########...',
      '.#############..',
      '###############.',
      '###############.',
      '####..###..####.',
      '###############.',
      '###############.',
      '###############.',
      '................',
      '................',
    ],
    [
      '................',
      '................',
      '...##########...',
      '..############..',
      '.##############.',
      '################',
      '################',
      '################',
      '####........####',
      '################',
      '################',
      '################',
      '################',
      '.##############.',
      '................',
      '................',
    ],
  ];

  it('contains ten stable 16x16 easy levels with one teaching help charge and power-ups enabled', () => {
    expect(levelPack.filter((level) => level.difficultyLabel === 'Easy')).toHaveLength(10);

    levelPack.slice(0, 10).forEach((level, index) => {
      expect(level.id).toBe(`level-${String(index + 1).padStart(2, '0')}`);
      expect(level.rows).toBe(16);
      expect(level.columns).toBe(16);
      expect(level.tiles.length).toBeGreaterThanOrEqual(minimumTileCounts[index]);
      expect(level.tiles.every((tile) => tile.paletteColor)).toBe(true);
      expect(level.difficultyLabel).toBe('Easy');
      expect(level.powerUps).toBe(true);
      expect(level.startingInventory?.hints).toBe(1);
      expect(level.startingInventory?.chainAttacks ?? 0).toBe(0);
      expect(level.photoImageUrl).toMatch(/^\.\/level-art\/level-\d\d-.+\.png$/);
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

  it('exposes named arrow patterns for the level builder', () => {
    expect(levelBuilderPatterns.map((pattern) => pattern.name)).toEqual([
      'edge-outward',
      'edge-side-step',
      'edge-inward-trap',
      'edge-alternating',
      'dopamine-run',
      'interior-turn',
    ]);
    expect(levelBuilderPatterns.every((pattern) => pattern.description.length > 20)).toBe(true);
  });

  it('mixes edge-facing arrows instead of filling long lines with one direction', () => {
    let easyTrapCount = 0;
    let mediumTrapCount = 0;

    for (const level of levelPack) {
      const trapCount = edgeInwardTrapCount(level);
      const complexityScore = edgeSideArrowRatio(level) + edgeInwardTrapRatio(level);

      expect(longestSameDirectionRun(level), level.id).toBeLessThanOrEqual(12);
      expect(complexityScore, level.id).toBeGreaterThanOrEqual(level.difficultyLabel === 'Medium' ? 0.35 : 0.28);

      if (level.difficultyLabel === 'Medium') {
        mediumTrapCount += trapCount;
      } else {
        easyTrapCount += trapCount;
      }
    }

    expect(easyTrapCount).toBeGreaterThanOrEqual(20);
    expect(mediumTrapCount).toBeGreaterThanOrEqual(40);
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

  it('lets easy levels teach charged power-up tiles through normal streak play', () => {
    const chargeableLevels = levelPack.slice(0, 10).filter((level) => {
      const state = createGameState(level);
      const solution = solveLevel(level);

      for (const move of solution.path) {
        resolveTileTap(state, move.tileIds[0]);
        if (state.tiles.some((tile) => tile.charged)) return true;
      }

      return state.tiles.some((tile) => tile.charged);
    });

    expect(chargeableLevels.length).toBeGreaterThan(0);
  });
});

function silhouetteFor(level: (typeof levelPack)[number]): string[] {
  return Array.from({ length: level.rows }, (_, row) =>
    Array.from({ length: level.columns }, (_, column) =>
      level.tiles.some((tile) => tile.row === row && tile.column === column) ? '#' : '.',
    ).join(''),
  );
}

function longestSameDirectionRun(level: (typeof levelPack)[number]): number {
  const byPoint = new Map(level.tiles.map((tile) => [`${tile.row},${tile.column}`, tile.direction]));
  let longest = 0;

  for (let row = 0; row < level.rows; row += 1) {
    let currentDirection = '';
    let currentLength = 0;

    for (let column = 0; column < level.columns; column += 1) {
      const direction = byPoint.get(`${row},${column}`) ?? '';
      if (direction && direction === currentDirection) {
        currentLength += 1;
      } else {
        currentDirection = direction;
        currentLength = direction ? 1 : 0;
      }
      longest = Math.max(longest, currentLength);
    }
  }

  for (let column = 0; column < level.columns; column += 1) {
    let currentDirection = '';
    let currentLength = 0;

    for (let row = 0; row < level.rows; row += 1) {
      const direction = byPoint.get(`${row},${column}`) ?? '';
      if (direction && direction === currentDirection) {
        currentLength += 1;
      } else {
        currentDirection = direction;
        currentLength = direction ? 1 : 0;
      }
      longest = Math.max(longest, currentLength);
    }
  }

  return longest;
}

function edgeSideArrowRatio(level: (typeof levelPack)[number]): number {
  const occupied = occupiedTileSet(level);
  const edgeTiles = level.tiles.filter((tile) => exposedShapeSide(tile, occupied));
  const sideArrows = edgeTiles.filter((tile) => edgeSideDirections(exposedShapeSide(tile, occupied)).includes(tile.direction));

  return edgeTiles.length === 0 ? 0 : sideArrows.length / edgeTiles.length;
}

function edgeInwardTrapCount(level: (typeof levelPack)[number]): number {
  const occupied = occupiedTileSet(level);
  return level.tiles.filter((tile) => edgeInwardDirection(exposedShapeSide(tile, occupied)) === tile.direction).length;
}

function edgeInwardTrapRatio(level: (typeof levelPack)[number]): number {
  const occupied = occupiedTileSet(level);
  const edgeTiles = level.tiles.filter((tile) => exposedShapeSide(tile, occupied));

  return edgeTiles.length === 0 ? 0 : edgeInwardTrapCount(level) / edgeTiles.length;
}

function occupiedTileSet(level: (typeof levelPack)[number]): Set<string> {
  return new Set(level.tiles.map((tile) => `${tile.row},${tile.column}`));
}

function exposedShapeSide(
  tile: (typeof levelPack)[number]['tiles'][number],
  occupied: Set<string>,
): 'top' | 'right' | 'bottom' | 'left' | null {
  if (!occupied.has(`${tile.row - 1},${tile.column}`)) return 'top';
  if (!occupied.has(`${tile.row},${tile.column + 1}`)) return 'right';
  if (!occupied.has(`${tile.row + 1},${tile.column}`)) return 'bottom';
  if (!occupied.has(`${tile.row},${tile.column - 1}`)) return 'left';
  return null;
}

function edgeInwardDirection(side: ReturnType<typeof exposedShapeSide>): string | null {
  if (side === 'top') return 'down';
  if (side === 'right') return 'left';
  if (side === 'bottom') return 'up';
  if (side === 'left') return 'right';
  return null;
}

function edgeSideDirections(side: ReturnType<typeof exposedShapeSide>): string[] {
  if (side === 'top' || side === 'bottom') return ['left', 'right'];
  if (side === 'left' || side === 'right') return ['up', 'down'];
  return [];
}
