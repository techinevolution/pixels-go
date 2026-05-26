import { generateLevel } from './generator';
import type { LevelDefinition } from './types';

const generatedFirstPlayableLevel = generateLevel({ seed: 42, difficulty: 6 });

export const firstPlayableLevel: LevelDefinition = {
  ...generatedFirstPlayableLevel,
  tiles: [
    ...generatedFirstPlayableLevel.tiles.map((tile) =>
      tile.id === 'tile-3' ? { ...tile, direction: 'left' as const } : tile,
    ),
    { id: 'demo-bad-right', row: 6, column: 1, direction: 'right' as const },
    { id: 'demo-lucky-up', row: 6, column: 4, direction: 'up' as const },
    { id: 'demo-unlock-right', row: 4, column: 4, direction: 'right' as const },
  ],
};

export const basicExitLevel: LevelDefinition = {
  id: 'basic-exit',
  title: 'Basic Exit',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [{ id: 'solo-right', row: 1, column: 1, direction: 'right' }],
};

export const basicCollisionLevel: LevelDefinition = {
  id: 'basic-collision',
  title: 'Basic Collision',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'blocked-right', row: 1, column: 1, direction: 'right' },
    { id: 'wall-left', row: 1, column: 3, direction: 'left' },
  ],
};

export const headOnCollisionLevel: LevelDefinition = {
  id: 'head-on-collision',
  title: 'Head-On Collision',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'head-on-right', row: 1, column: 1, direction: 'right' },
    { id: 'head-on-left', row: 1, column: 2, direction: 'left' },
  ],
};

export const luckyLevel: LevelDefinition = {
  id: 'lucky',
  title: 'Lucky',
  rows: 4,
  columns: 4,
  hearts: 3,
  tiles: [
    { id: 'lucky-right', row: 2, column: 0, direction: 'right' },
    { id: 'lucky-up', row: 2, column: 2, direction: 'up' },
  ],
};

export const shoveClearLevel: LevelDefinition = {
  id: 'shove-clear',
  title: 'Shove Clear',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'push-right', row: 1, column: 0, direction: 'right' },
    { id: 'shove-right-a', row: 1, column: 1, direction: 'right' },
    { id: 'shove-right-b', row: 1, column: 2, direction: 'right' },
  ],
};

export const shoveGapFailLevel: LevelDefinition = {
  id: 'shove-gap-fail',
  title: 'Shove Gap Fail',
  rows: 3,
  columns: 6,
  hearts: 3,
  tiles: [
    { id: 'push-right', row: 1, column: 0, direction: 'right' },
    { id: 'shove-right-a', row: 1, column: 1, direction: 'right' },
    { id: 'shove-right-b', row: 1, column: 2, direction: 'right' },
    { id: 'gap-blocker-left', row: 1, column: 4, direction: 'left' },
  ],
};

export const shoveFailLevel: LevelDefinition = {
  id: 'shove-fail',
  title: 'Shove Fail',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'push-right', row: 1, column: 0, direction: 'right' },
    { id: 'shove-right-a', row: 1, column: 1, direction: 'right' },
    { id: 'shove-right-b', row: 1, column: 2, direction: 'right' },
    { id: 'blocker-left', row: 1, column: 3, direction: 'left' },
  ],
};
