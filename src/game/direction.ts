import type { BoardPoint, Direction } from './types';

export const directionColors: Record<Direction, string> = {
  up: '#ffd84d',
  right: '#ff4f5f',
  down: '#38d66b',
  left: '#45a3ff',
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
