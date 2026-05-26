import { solveLevel } from './solver';
import type { Direction, LevelDefinition } from './types';

interface GenerateOptions {
  seed: number;
  difficulty: number;
}

interface Template {
  name: string;
  cells: Array<[number, number]>;
}

const templates: Template[] = [
  {
    name: 'compact-blob',
    cells: [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
    ],
  },
  {
    name: 'diamond',
    cells: [
      [0, 2],
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 0],
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
      [3, 1],
      [3, 2],
      [3, 3],
      [4, 2],
    ],
  },
  {
    name: 'ring-break',
    cells: [
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 3],
      [2, 0],
      [2, 2],
      [2, 3],
      [3, 1],
      [3, 2],
    ],
  },
];

const directions: Direction[] = ['up', 'right', 'down', 'left'];

export function generateLevel(options: GenerateOptions): LevelDefinition {
  const difficulty = clampDifficulty(options.difficulty);
  const random = seeded(options.seed);
  const template = templates[Math.floor(random() * templates.length)];
  const growth = Math.max(0, difficulty - 2);
  const rows = 5 + growth;
  const columns = 6 + growth;
  const cells = expandCells(template.cells, rows, columns, difficulty);

  const level: LevelDefinition = {
    id: `generated-${template.name}-${options.seed}-${difficulty}`,
    title: `Generated ${difficulty}`,
    rows,
    columns,
    hearts: 3,
    tiles: cells.map(([row, column], index) => ({
      id: `tile-${index}`,
      row,
      column,
      direction: directionForEscape(row, column, rows, columns, directions[Math.floor(random() * directions.length)]),
    })),
  };

  if (solveLevel(level).solved) return level;

  const repairedLevel: LevelDefinition = {
    ...level,
    tiles: level.tiles.map((tile, index) => (index === 0 ? { ...tile, direction: 'up' } : tile)),
  };

  if (solveLevel(repairedLevel).solved) return repairedLevel;

  const escapeLevel: LevelDefinition = {
    ...level,
    tiles: level.tiles.map((tile) => ({
      ...tile,
      direction: directionForEscape(tile.row, tile.column, rows, columns, 'up'),
    })),
  };

  if (solveLevel(escapeLevel).solved) return escapeLevel;

  throw new Error(`Unable to generate a solvable level for seed ${options.seed} difficulty ${difficulty}`);
}

function clampDifficulty(difficulty: number): number {
  return Math.max(1, Math.min(6, Math.floor(difficulty)));
}

function expandCells(
  cells: Array<[number, number]>,
  rows: number,
  columns: number,
  difficulty: number,
): Array<[number, number]> {
  const expanded = new Set<string>();

  for (const [row, column] of cells) {
    addCell(expanded, row, column, rows, columns);

    if (difficulty >= 3 && (row + column) % 2 === 0) {
      addCell(expanded, row + 1, column, rows, columns);
    }

    if (difficulty >= 4 && (row + column) % 3 === 0) {
      addCell(expanded, row, column + 1, rows, columns);
    }

    if (difficulty >= 5 && (row + column) % 2 === 1) {
      addCell(expanded, row + 1, column + 1, rows, columns);
    }

    if (difficulty >= 6 && row > 0) {
      addCell(expanded, row - 1, column, rows, columns);
    }
  }

  return Array.from(expanded, (key) => key.split(',').map(Number) as [number, number]).sort(
    ([leftRow, leftColumn], [rightRow, rightColumn]) => leftRow - rightRow || leftColumn - rightColumn,
  );
}

function addCell(cells: Set<string>, row: number, column: number, rows: number, columns: number): void {
  if (row < 0 || column < 0 || row >= rows || column >= columns) return;
  cells.add(`${row},${column}`);
}

function directionForEscape(
  row: number,
  column: number,
  rows: number,
  columns: number,
  fallback: Direction,
): Direction {
  if (row === 0) return 'up';
  if (column === columns - 1) return 'right';
  if (row === rows - 1) return 'down';
  if (column === 0) return 'left';

  const edgeDistances: Array<[Direction, number]> = [
    ['up', row],
    ['right', columns - 1 - column],
    ['down', rows - 1 - row],
    ['left', column],
  ];
  const nearestDistance = Math.min(...edgeDistances.map(([, distance]) => distance));
  const nearestDirections = edgeDistances
    .filter(([, distance]) => distance === nearestDistance)
    .map(([direction]) => direction);

  return nearestDirections.includes(fallback) ? fallback : nearestDirections[0];
}

function seeded(seed: number): () => number {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;

  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}
