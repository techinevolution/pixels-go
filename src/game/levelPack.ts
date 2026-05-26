import type { Direction, LevelDefinition, Tile } from './types';

export { solutionPathForLevel } from './solver';

type LevelTile = Omit<Tile, 'status'>;

interface Cell {
  row: number;
  column: number;
  direction?: Direction;
  paletteColor?: string;
}

interface LevelShape {
  title: string;
  difficultyLabel: string;
  theme: string;
  backgroundMode: 'light' | 'dark';
  rows?: number;
  columns?: number;
  powerUps?: boolean;
  startingInventory?: LevelDefinition['startingInventory'];
  cells: Cell[];
}

const palette = [
  '#f7c7d9',
  '#d7c2f4',
  '#c3ddf7',
  '#bfe6da',
  '#f8ddb4',
  '#e7b48d',
  '#b98a6d',
  '#f3e6bf',
];

const easyShapes: LevelShape[] = [
  {
    title: 'Level 1: Sprinkle Start',
    difficultyLabel: 'Easy',
    theme: 'sprinkle',
    backgroundMode: 'light',
    cells: [
      ...rect(3, 6, 2, 7),
      ...rect(2, 2, 3, 6),
      ...rect(7, 7, 3, 5),
      ...shoveLine(3, 5, 7, 'right'),
      ...badTrap(5, 2, 3),
    ],
  },
  {
    title: 'Level 2: Two Bites',
    difficultyLabel: 'Easy',
    theme: 'two-islands',
    backgroundMode: 'light',
    cells: [
      ...rect(2, 6, 1, 3),
      ...rect(2, 6, 6, 8),
      ...rect(4, 4, 4, 5),
      ...shoveLine(2, 6, 8, 'right'),
    ],
  },
  {
    title: 'Level 3: Cross Glaze',
    difficultyLabel: 'Easy',
    theme: 'cross',
    backgroundMode: 'dark',
    cells: [
      ...rect(1, 8, 4, 5),
      ...rect(4, 5, 1, 8),
      ...shoveLine(4, 6, 8, 'right'),
      ...badTrap(5, 4, 3),
    ],
  },
  {
    title: 'Level 4: Broken Ring',
    difficultyLabel: 'Easy',
    theme: 'ring',
    backgroundMode: 'dark',
    cells: [...brokenRing(), ...shoveLine(1, 6, 8, 'right')],
  },
  {
    title: 'Level 5: Diagonal Drizzle',
    difficultyLabel: 'Easy',
    theme: 'drizzle',
    backgroundMode: 'light',
    cells: [...diagonalBand(), ...shoveLine(7, 7, 9, 'right')],
  },
  {
    title: 'Level 6: Donut Preview',
    difficultyLabel: 'Easy',
    theme: 'donut-preview',
    backgroundMode: 'light',
    cells: [...donutPreview(), ...shoveLine(2, 6, 8, 'right'), ...luckyPair()],
  },
  {
    title: 'Level 7: Frosting Blob',
    difficultyLabel: 'Easy',
    theme: 'blob',
    backgroundMode: 'dark',
    cells: [...ellipseBlob(), ...shoveLine(3, 6, 8, 'right')],
  },
  {
    title: 'Level 8: Conveyor Lines',
    difficultyLabel: 'Easy',
    theme: 'conveyors',
    backgroundMode: 'dark',
    cells: [...conveyorLines(), ...shoveLine(4, 1, 8, 'right')],
  },
  {
    title: 'Level 9: Lucky Mix',
    difficultyLabel: 'Easy',
    theme: 'lucky-mix',
    backgroundMode: 'light',
    cells: [...jaggedMix(), ...shoveLine(2, 5, 8, 'right'), ...luckyPair()],
  },
  {
    title: 'Level 10: Full Box Test',
    difficultyLabel: 'Easy',
    theme: 'stress',
    backgroundMode: 'dark',
    cells: [...denseStress(), ...shoveLine(0, 5, 8, 'right'), ...badTrap(6, 2, 4)],
  },
];

const mediumShapes: LevelShape[] = [
  {
    title: 'Medium 1: Glaze Stack',
    difficultyLabel: 'Medium',
    theme: 'medium-stack',
    backgroundMode: 'dark',
    rows: 14,
    columns: 14,
    powerUps: true,
    startingInventory: { hints: 1 },
    cells: [...rect(1, 5, 2, 11, 'up'), ...rect(8, 12, 2, 11, 'down'), ...shoveLine(6, 3, 10, 'right')],
  },
  {
    title: 'Medium 2: Split Frosting',
    difficultyLabel: 'Medium',
    theme: 'medium-split',
    backgroundMode: 'light',
    rows: 14,
    columns: 14,
    powerUps: true,
    startingInventory: { hints: 1 },
    cells: [
      ...rect(2, 11, 1, 4, 'left'),
      ...rect(2, 11, 9, 12, 'right'),
      ...rect(1, 4, 5, 8, 'up'),
      ...rect(9, 12, 5, 8, 'down'),
      ...shoveLine(6, 4, 9, 'right'),
    ],
  },
  {
    title: 'Medium 3: Box Bite',
    difficultyLabel: 'Medium',
    theme: 'medium-ring',
    backgroundMode: 'dark',
    rows: 14,
    columns: 14,
    powerUps: true,
    startingInventory: { hints: 1 },
    cells: [...mediumRing(), ...rect(3, 5, 5, 8, 'up'), ...rect(8, 10, 5, 8, 'down')],
  },
  {
    title: 'Medium 4: Conveyor Frost',
    difficultyLabel: 'Medium',
    theme: 'medium-conveyor',
    backgroundMode: 'light',
    rows: 14,
    columns: 14,
    powerUps: true,
    startingInventory: { hints: 1 },
    cells: [
      ...rect(1, 1, 1, 12, 'right'),
      ...rect(3, 3, 1, 12, 'left'),
      ...rect(5, 5, 1, 12, 'right'),
      ...rect(7, 7, 1, 12, 'left'),
      ...rect(9, 9, 1, 12, 'right'),
      ...rect(11, 11, 1, 12, 'left'),
      ...rect(2, 10, 6, 7, 'up'),
    ],
  },
  {
    title: 'Medium 5: Dense Sampler',
    difficultyLabel: 'Medium',
    theme: 'medium-dense',
    backgroundMode: 'dark',
    rows: 14,
    columns: 14,
    powerUps: true,
    startingInventory: { hints: 1 },
    cells: [...mediumDense()],
  },
];

export const levelPack: LevelDefinition[] = [
  ...easyShapes.map((shape, index) => buildLevel(`level-${String(index + 1).padStart(2, '0')}`, shape)),
  ...mediumShapes.map((shape, index) => buildLevel(`medium-${String(index + 1).padStart(2, '0')}`, shape)),
];

export function getLevelByIndex(index: number): LevelDefinition {
  const boundedIndex = Math.max(0, Math.min(levelPack.length - 1, Math.floor(index)));
  return levelPack[boundedIndex];
}

function buildLevel(id: string, shape: LevelShape): LevelDefinition {
  const rows = shape.rows ?? 10;
  const columns = shape.columns ?? 10;
  const cells = new Map<string, Cell>();
  const addCell = (cell: Cell) => {
    if (cell.row < 0 || cell.column < 0 || cell.row >= rows || cell.column >= columns) return;

    const key = `${cell.row},${cell.column}`;
    cells.set(key, cell);
  };

  shape.cells.forEach(addCell);

  const tiles: LevelTile[] = Array.from(cells.values())
    .sort((left, right) => left.row - right.row || left.column - right.column)
    .map((cell, tileIndex) => ({
      id: `${id}-tile-${String(tileIndex + 1).padStart(2, '0')}`,
      row: cell.row,
      column: cell.column,
      direction: cell.direction ?? directionForEscape(cell.row, cell.column, rows, columns),
      paletteColor: cell.paletteColor ?? colorForCell(cell.row, cell.column, id),
    }));

  return {
    id,
    title: shape.title,
    rows,
    columns,
    hearts: 3,
    difficultyLabel: shape.difficultyLabel,
    theme: shape.theme,
    backgroundMode: shape.backgroundMode,
    powerUps: shape.powerUps ?? false,
    startingInventory: shape.startingInventory,
    tiles,
  };
}

function colorForCell(row: number, column: number, levelId: string): string {
  return palette[(row * 3 + column + levelId.length) % palette.length];
}

function directionForEscape(row: number, column: number, rows: number, columns: number): Direction {
  if (row <= 1) return 'up';
  if (row >= rows - 2) return 'down';
  if (column <= 1) return 'left';
  if (column >= columns - 2) return 'right';

  const edgeDistances: Array<[Direction, number]> = [
    ['up', row],
    ['right', columns - 1 - column],
    ['down', rows - 1 - row],
    ['left', column],
  ];
  return edgeDistances.sort((left, right) => left[1] - right[1])[0][0];
}

function rect(
  rowStart: number,
  rowEnd: number,
  columnStart: number,
  columnEnd: number,
  direction?: Direction,
): Cell[] {
  const cells: Cell[] = [];
  for (let row = rowStart; row <= rowEnd; row += 1) {
    for (let column = columnStart; column <= columnEnd; column += 1) {
      cells.push({ row, column, direction });
    }
  }
  return cells;
}

function ring(rowStart: number, rowEnd: number, columnStart: number, columnEnd: number): Cell[] {
  return rect(rowStart, rowEnd, columnStart, columnEnd).filter(
    (cell) => cell.row === rowStart || cell.row === rowEnd || cell.column === columnStart || cell.column === columnEnd,
  );
}

function diagonalBand(): Cell[] {
  const cells: Cell[] = [];
  for (let row = 1; row <= 8; row += 1) {
    for (let offset = 0; offset <= 2; offset += 1) {
      cells.push({ row, column: Math.min(9, row + offset - 1) });
    }
  }
  return cells;
}

function ellipseBlob(): Cell[] {
  return rect(1, 8, 1, 8).filter((cell) => {
    const rowDistance = (cell.row - 4.5) / 3;
    const columnDistance = (cell.column - 4.5) / 4;
    return rowDistance * rowDistance + columnDistance * columnDistance <= 1;
  });
}

function shoveLine(row: number, columnStart: number, columnEnd: number, direction: Direction): Cell[] {
  return rect(row, row, columnStart, columnEnd).map((cell) => ({ ...cell, direction }));
}

function badTrap(row: number, column: number, blockerRow: number): Cell[] {
  return [
    { row, column, direction: 'right' },
    { row, column: column + 1, direction: 'up' },
    { row: blockerRow, column: column + 1, direction: 'left' },
  ];
}

function brokenRing(): Cell[] {
  return ring(1, 8, 1, 8).filter(
    (cell) =>
      !(cell.row === 1 && cell.column === 1) &&
      !(cell.row === 1 && cell.column === 5) &&
      !(cell.row === 5 && cell.column === 8) &&
      !(cell.row === 8 && cell.column === 4),
  );
}

function donutPreview(): Cell[] {
  return rect(1, 8, 1, 8).filter((cell) => {
    const rowDistance = (cell.row - 4.5) / 3.45;
    const columnDistance = (cell.column - 4.5) / 3.45;
    const distance = rowDistance * rowDistance + columnDistance * columnDistance;
    return distance <= 1.08 && distance >= 0.22;
  });
}

function conveyorLines(): Cell[] {
  return [
    ...rect(2, 2, 1, 8),
    ...rect(4, 4, 1, 8),
    ...rect(6, 6, 1, 8),
    ...rect(8, 8, 1, 8),
    ...rect(3, 7, 4, 5),
  ];
}

function jaggedMix(): Cell[] {
  return [
    ...rect(1, 2, 2, 7),
    ...rect(3, 4, 1, 8),
    ...rect(5, 6, 0, 9),
    ...rect(7, 7, 2, 8),
    ...rect(8, 8, 3, 6),
  ].filter(
    (cell) =>
      !(cell.row === 1 && cell.column === 2) &&
      !(cell.row === 3 && cell.column === 8) &&
      !(cell.row === 5 && cell.column === 4) &&
      !(cell.row === 6 && cell.column === 1) &&
      !(cell.row === 7 && cell.column === 7),
  );
}

function denseStress(): Cell[] {
  return rect(0, 9, 0, 9).filter(
    (cell) =>
      !(cell.row === 0 && (cell.column === 0 || cell.column === 9)) &&
      !(cell.row === 9 && (cell.column === 0 || cell.column === 9)) &&
      !(cell.row >= 4 && cell.row <= 5 && (cell.column === 4 || cell.column === 5)),
  );
}

function luckyPair(): Cell[] {
  return [
    { row: 6, column: 2, direction: 'right', paletteColor: '#f0a6ca' },
    { row: 6, column: 5, direction: 'up', paletteColor: '#a7d5f2' },
    { row: 4, column: 5, direction: 'right', paletteColor: '#f5d487' },
  ];
}

function mediumRing(): Cell[] {
  return rect(1, 12, 1, 12).filter(
    (cell) =>
      cell.row <= 2 ||
      cell.row >= 11 ||
      cell.column <= 2 ||
      cell.column >= 11 ||
      (cell.row >= 5 && cell.row <= 8 && (cell.column === 5 || cell.column === 8)),
  );
}

function mediumDense(): Cell[] {
  return rect(1, 12, 1, 12).filter((cell) => {
    if (cell.row >= 6 && cell.row <= 7 && cell.column >= 6 && cell.column <= 7) return false;
    if ((cell.row === 2 || cell.row === 11) && (cell.column === 2 || cell.column === 11)) return false;
    return true;
  });
}
