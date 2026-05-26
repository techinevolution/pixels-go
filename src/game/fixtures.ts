import type { LevelDefinition } from './types';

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
