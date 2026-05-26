import type { BoardPoint, Direction } from './types';

export const directionColors: Record<Direction, string> = {
  up: '#fff8e8',
  right: '#fff8e8',
  down: '#fff8e8',
  left: '#fff8e8',
};

export function directionVector(direction: Direction): BoardPoint {
  switch (direction) {
    case 'up':
      return { row: -1, column: 0 };
    case 'right':
      return { row: 0, column: 1 };
    case 'down':
      return { row: 1, column: 0 };
    case 'left':
      return { row: 0, column: -1 };
  }
}

export function isInsideBoard(point: BoardPoint, rows: number, columns: number): boolean {
  return point.row >= 0 && point.column >= 0 && point.row < rows && point.column < columns;
}
