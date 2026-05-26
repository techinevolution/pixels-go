import type { Direction, LevelDefinition, Tile } from './types';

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

const rowOneShove: Cell[] = [
  { row: 1, column: 0, direction: 'right' },
  { row: 1, column: 1, direction: 'right' },
  { row: 1, column: 2, direction: 'right' },
  { row: 1, column: 3, direction: 'right' },
];

const heartBreakTrap: Cell[] = [
  { row: 8, column: 1, direction: 'right' },
  { row: 8, column: 4, direction: 'up' },
  { row: 6, column: 4, direction: 'right' },
];

const shapes: LevelShape[] = [
  {
    title: 'Level 1: Sprinkle Start',
    difficultyLabel: 'Easy',
    theme: 'sprinkle',
    backgroundMode: 'light',
    cells: [...rect(0, 6, 0, 9), ...rect(2, 4, 2, 5), ...rect(3, 3, 6, 7)],
  },
  {
    title: 'Level 2: Two Bites',
    difficultyLabel: 'Easy',
    theme: 'two-islands',
    backgroundMode: 'light',
    cells: [...rect(0, 7, 0, 9), ...rect(2, 5, 1, 3), ...rect(3, 6, 6, 8), ...rect(4, 4, 4, 5)],
  },
  {
    title: 'Level 3: Cross Glaze',
    difficultyLabel: 'Medium',
    theme: 'cross',
    backgroundMode: 'dark',
    cells: [...rect(0, 8, 0, 9), ...rect(2, 7, 4, 5), ...rect(4, 5, 1, 8)],
  },
  {
    title: 'Level 4: Broken Ring',
    difficultyLabel: 'Medium',
    theme: 'ring',
    backgroundMode: 'dark',
    cells: [...rect(0, 8, 0, 9), ...ring(2, 7, 2, 7)],
  },
  {
    title: 'Level 5: Diagonal Drizzle',
    difficultyLabel: 'Medium',
    theme: 'drizzle',
    backgroundMode: 'light',
    cells: [...rect(0, 8, 0, 9), ...diagonalBand()],
  },
  {
    title: 'Level 6: Donut Preview',
    difficultyLabel: 'Hard',
    theme: 'donut-preview',
    backgroundMode: 'light',
    cells: [...rect(0, 8, 0, 9), ...ring(2, 7, 1, 8), ...rect(4, 5, 4, 5)],
  },
  {
    title: 'Level 7: Frosting Blob',
    difficultyLabel: 'Hard',
    theme: 'blob',
    backgroundMode: 'dark',
    cells: [...rect(0, 8, 0, 9), ...ellipseBlob()],
  },
  {
    title: 'Level 8: Conveyor Lines',
    difficultyLabel: 'Hard',
    theme: 'conveyors',
    backgroundMode: 'dark',
    cells: [...rect(0, 8, 0, 9), ...rect(2, 7, 1, 8), ...horizontalLine(4, 0, 9, 'right')],
  },
  {
    title: 'Level 9: Lucky Mix',
    difficultyLabel: 'Hard',
    theme: 'lucky-mix',
    backgroundMode: 'light',
    cells: [...rect(0, 8, 0, 9), ...rect(2, 7, 0, 9), ...luckyPair()],
  },
  {
    title: 'Level 10: Full Box Test',
    difficultyLabel: 'Hard',
    theme: 'stress',
    backgroundMode: 'dark',
    cells: [...rect(0, 8, 0, 9), ...rect(2, 7, 0, 9), ...rect(9, 9, 0, 9)],
  },
];

export const levelPack: LevelDefinition[] = shapes.map((shape, index) => buildLevel(index, shape));

export function getLevelByIndex(index: number): LevelDefinition {
  const boundedIndex = Math.max(0, Math.min(levelPack.length - 1, Math.floor(index)));
  return levelPack[boundedIndex];
}

function buildLevel(index: number, shape: LevelShape): LevelDefinition {
  const cells = new Map<string, Cell>();
  const addCell = (cell: Cell) => {
    if (cell.row < 0 || cell.column < 0 || cell.row >= 10 || cell.column >= 10) return;
    if (cell.row === 1 && !rowOneShove.some((item) => item.row === cell.row && item.column === cell.column)) return;
    if (cell.row === 8 && !heartBreakTrap.some((item) => item.row === cell.row && item.column === cell.column)) return;
    if (cell.column === 4 && cell.row < 8 && cell.row !== 6) return;
    if (cell.row === 6 && cell.column > 4) return;
    if (cell.row === 9 && cell.column === 4) return;

    const key = `${cell.row},${cell.column}`;
    cells.set(key, cell);
  };

  [...shape.cells, ...rowOneShove, ...heartBreakTrap].forEach(addCell);

  const tiles: LevelTile[] = Array.from(cells.values())
    .sort((left, right) => left.row - right.row || left.column - right.column)
    .map((cell, tileIndex) => ({
      id: `level-${String(index + 1).padStart(2, '0')}-tile-${String(tileIndex + 1).padStart(2, '0')}`,
      row: cell.row,
      column: cell.column,
      direction: cell.direction ?? directionForEscape(cell.row, cell.column),
      paletteColor: cell.paletteColor ?? colorForCell(cell.row, cell.column, index),
    }));

  return {
    id: `level-${String(index + 1).padStart(2, '0')}`,
    title: shape.title,
    rows: 10,
    columns: 10,
    hearts: 3,
    difficultyLabel: shape.difficultyLabel,
    theme: shape.theme,
    backgroundMode: shape.backgroundMode,
    tiles,
  };
}

function colorForCell(row: number, column: number, levelIndex: number): string {
  return palette[(row * 3 + column + levelIndex) % palette.length];
}

function directionForEscape(row: number, column: number): Direction {
  if (row <= 1) return 'up';
  if (row >= 8) return 'down';
  if (column <= 1) return 'left';
  if (column >= 8) return 'right';

  const edgeDistances: Array<[Direction, number]> = [
    ['up', row],
    ['right', 9 - column],
    ['down', 9 - row],
    ['left', column],
  ];
  return edgeDistances.sort((left, right) => left[1] - right[1])[0][0];
}

function rect(rowStart: number, rowEnd: number, columnStart: number, columnEnd: number): Cell[] {
  const cells: Cell[] = [];
  for (let row = rowStart; row <= rowEnd; row += 1) {
    for (let column = columnStart; column <= columnEnd; column += 1) {
      cells.push({ row, column });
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
  for (let row = 2; row <= 7; row += 1) {
    for (let offset = 0; offset <= 2; offset += 1) {
      cells.push({ row, column: Math.min(9, row + offset) });
    }
  }
  return cells;
}

function ellipseBlob(): Cell[] {
  return rect(2, 7, 1, 8).filter((cell) => {
    const rowDistance = (cell.row - 4.5) / 3;
    const columnDistance = (cell.column - 4.5) / 4;
    return rowDistance * rowDistance + columnDistance * columnDistance <= 1;
  });
}

function horizontalLine(row: number, columnStart: number, columnEnd: number, direction: Direction): Cell[] {
  return rect(row, row, columnStart, columnEnd).map((cell) => ({ ...cell, direction }));
}

function luckyPair(): Cell[] {
  return [
    { row: 6, column: 2, direction: 'right', paletteColor: '#f0a6ca' },
    { row: 6, column: 5, direction: 'up', paletteColor: '#a7d5f2' },
    { row: 4, column: 5, direction: 'right', paletteColor: '#f5d487' },
  ];
}
