export type Direction = 'up' | 'right' | 'down' | 'left';

export type TileStatus = 'active' | 'exiting' | 'removed';

export type PowerUpKind = 'heart' | 'hint' | 'chainAttack';

export interface CollectedReward {
  tileId: string;
  powerUp: PowerUpKind;
  grantedPowerUp: PowerUpKind;
}

export interface SolutionPathMove {
  kind: 'clear' | 'lucky' | 'shove-clear';
  tileIds: string[];
}

export interface Tile {
  id: string;
  row: number;
  column: number;
  direction: Direction;
  status: TileStatus;
  charged?: boolean;
  pendingPowerUp?: PowerUpKind;
  exitStartedAt?: number;
  exitGroupId?: string;
  paletteColor?: string;
}

export interface LevelDefinition {
  id: string;
  title: string;
  rows: number;
  columns: number;
  hearts: number | 'infinite';
  difficultyLabel?: string;
  theme?: string;
  setId?: string;
  setTitle?: string;
  photoImageUrl?: string;
  backgroundMode?: 'light' | 'dark';
  powerUps?: boolean;
  startingInventory?: Partial<InventoryState>;
  solutionPath?: SolutionPathMove[];
  tiles: Array<Omit<Tile, 'status'>>;
}

export interface StreakState {
  count: number;
  meter: number;
  threshold: number;
}

export interface ScoreEvent {
  points: number;
  label: string;
  bold: boolean;
  exitTileIds: string[];
  multiplier: number;
}

export interface InventoryState {
  hints: number;
  chainAttacks: number;
}

export interface GameState {
  level: LevelDefinition;
  hearts: number | 'infinite';
  maxHearts: number;
  score: number;
  streak: StreakState;
  inventory: InventoryState;
  tiles: Tile[];
  lastEvent: MoveResult | null;
}

export interface BoardPoint {
  row: number;
  column: number;
}

export type MoveResult =
  | { kind: 'clear'; tileIds: string[]; rewards?: CollectedReward[]; score?: ScoreEvent }
  | { kind: 'lucky'; tileIds: string[]; rewards?: CollectedReward[]; score?: ScoreEvent }
  | { kind: 'shove-clear'; tileIds: string[]; bonusTileIds?: string[]; rewards?: CollectedReward[]; score?: ScoreEvent }
  | { kind: 'shove-heartbreak'; tileIds: string[]; hitTileId: string }
  | { kind: 'bad-collision'; tileIds: string[]; hitTileId: string }
  | { kind: 'chain-miss'; point: { x: number; y: number } }
  | { kind: 'ignored'; tileId: string; reason: 'missing' | 'inactive' };
