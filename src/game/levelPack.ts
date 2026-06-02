import { solutionPathForLevel } from './solver';
import type { Direction, LevelDefinition, Tile } from './types';

export { solutionPathForLevel };

type LevelTile = Omit<Tile, 'status'>;
type LevelBuilderPatternName =
  | 'edge-outward'
  | 'edge-side-step'
  | 'edge-inward-trap'
  | 'edge-alternating'
  | 'dopamine-run'
  | 'interior-turn';

interface LevelBuilderPattern {
  name: LevelBuilderPatternName;
  description: string;
}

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
  setId?: string;
  setTitle?: string;
  photoImageUrl?: string;
  backgroundMode: 'light' | 'dark';
  rows?: number;
  columns?: number;
  powerUps?: boolean;
  startingInventory?: LevelDefinition['startingInventory'];
  cells: Cell[];
}

export const levelBuilderPatterns: LevelBuilderPattern[] = [
  {
    name: 'edge-outward',
    description: 'A safe edge tile points off the board and gives the player an obvious cleanup move.',
  },
  {
    name: 'edge-side-step',
    description: 'An edge tile points along the rim with up/down or left/right motion to create readable variety.',
  },
  {
    name: 'edge-inward-trap',
    description: 'An edge tile points back into the board to catch rushed taps and create heartbeat-risk decisions.',
  },
  {
    name: 'edge-alternating',
    description: 'Neighboring edge tiles alternate between outward and side-step arrows to avoid straight-line spam.',
  },
  {
    name: 'dopamine-run',
    description: 'A short same-direction line remains as a satisfying shove or quick cleanup payoff.',
  },
  {
    name: 'interior-turn',
    description: 'Interior tiles bend toward nearby exits with occasional perpendicular turns for puzzle texture.',
  },
];

const levelBuilderPatternDirections: Record<string, Record<string, Direction>> = {
  'level-01': {
    '2,3': 'right',
    '3,3': 'left',
    '3,5': 'right',
    '3,6': 'right',
    '5,2': 'right',
    '5,3': 'up',
    '5,6': 'down',
    '6,4': 'left',
    '7,3': 'left',
    '7,5': 'left',
    '7,6': 'right',
  },
  'level-02': {
    '2,1': 'down',
    '2,3': 'left',
    '2,6': 'right',
    '2,7': 'right',
    '3,3': 'right',
    '4,3': 'down',
    '4,4': 'left',
    '4,5': 'up',
    '5,6': 'right',
    '5,8': 'down',
    '6,6': 'up',
  },
  'level-03': {
    '1,4': 'right',
    '2,4': 'left',
    '2,5': 'right',
    '3,4': 'left',
    '3,5': 'left',
    '4,2': 'up',
    '4,3': 'up',
    '5,1': 'down',
    '5,2': 'down',
    '5,4': 'right',
    '5,5': 'up',
    '5,6': 'down',
    '5,7': 'up',
    '6,4': 'up',
    '6,5': 'right',
    '7,4': 'left',
    '7,5': 'left',
    '8,4': 'up',
    '8,5': 'right',
  },
  'level-04': {
    '1,2': 'up',
    '1,4': 'up',
    '1,6': 'right',
    '1,7': 'right',
    '1,8': 'right',
    '2,1': 'right',
    '2,8': 'up',
    '3,1': 'right',
    '4,1': 'right',
    '5,1': 'right',
    '6,8': 'up',
    '7,1': 'up',
    '7,8': 'down',
    '8,1': 'left',
    '8,2': 'left',
    '8,5': 'right',
    '8,6': 'up',
    '8,7': 'right',
    '8,8': 'right',
  },
  'level-05': {
    '1,0': 'right',
    '2,1': 'down',
    '2,2': 'left',
    '2,3': 'left',
    '3,2': 'right',
    '3,4': 'right',
    '4,5': 'right',
    '5,4': 'left',
    '6,5': 'left',
    '6,7': 'down',
    '8,9': 'right',
  },
  'level-06': {
    '1,4': 'right',
    '2,4': 'down',
    '2,6': 'right',
    '2,7': 'right',
    '3,2': 'right',
    '3,3': 'right',
    '3,7': 'up',
    '4,2': 'up',
    '4,3': 'up',
    '4,5': 'right',
    '4,8': 'down',
    '5,1': 'down',
    '5,2': 'down',
    '5,3': 'down',
    '6,2': 'right',
    '6,3': 'right',
    '6,5': 'up',
    '6,6': 'down',
    '6,7': 'down',
    '7,2': 'left',
    '7,3': 'left',
    '7,6': 'right',
    '8,5': 'right',
  },
  'level-07': {
    '1,3': 'right',
    '2,3': 'right',
    '3,2': 'right',
    '3,6': 'right',
    '4,3': 'down',
    '5,1': 'down',
    '5,6': 'down',
    '6,4': 'left',
    '7,3': 'left',
    '7,6': 'right',
  },
  'level-08': {
    '2,1': 'right',
    '2,7': 'down',
    '2,8': 'up',
    '3,4': 'left',
    '4,1': 'right',
    '4,2': 'right',
    '4,3': 'right',
    '4,4': 'right',
    '4,7': 'down',
    '4,8': 'up',
    '5,4': 'left',
    '5,5': 'up',
    '6,4': 'left',
    '6,6': 'down',
    '6,8': 'up',
    '7,4': 'left',
    '7,5': 'left',
    '8,1': 'up',
    '8,2': 'left',
    '8,4': 'up',
    '8,5': 'right',
    '8,7': 'right',
    '8,8': 'right',
  },
  'level-09': {
    '1,7': 'left',
    '2,5': 'right',
    '2,6': 'right',
    '2,7': 'right',
    '2,8': 'up',
    '3,1': 'up',
    '3,5': 'left',
    '3,7': 'up',
    '4,3': 'down',
    '4,4': 'left',
    '4,5': 'right',
    '4,8': 'down',
    '5,1': 'down',
    '5,5': 'up',
    '5,6': 'down',
    '5,9': 'up',
    '6,0': 'down',
    '6,2': 'right',
    '6,5': 'up',
    '7,2': 'left',
    '7,8': 'down',
    '8,3': 'left',
    '8,5': 'right',
    '8,6': 'right',
  },
  'level-10': {
    '0,3': 'right',
    '0,5': 'right',
    '0,6': 'right',
    '0,7': 'right',
    '0,8': 'right',
    '1,0': 'down',
    '1,4': 'right',
    '2,2': 'left',
    '2,7': 'right',
    '3,0': 'down',
    '3,4': 'up',
    '3,5': 'up',
    '4,6': 'up',
    '4,8': 'up',
    '4,9': 'down',
    '5,1': 'up',
    '5,3': 'up',
    '5,6': 'left',
    '6,2': 'left',
    '6,3': 'up',
    '6,5': 'down',
    '6,9': 'down',
    '7,2': 'right',
    '7,7': 'up',
    '8,0': 'left',
    '8,5': 'right',
    '8,9': 'right',
    '9,1': 'left',
    '9,4': 'right',
    '9,6': 'right',
    '9,8': 'right',
  },
  'medium-01': {
    '1,2': 'left',
    '1,5': 'right',
    '1,7': 'right',
    '1,11': 'right',
    '2,11': 'left',
    '3,2': 'up',
    '4,2': 'up',
    '4,10': 'up',
    '5,2': 'right',
    '5,3': 'up',
    '5,4': 'up',
    '5,10': 'up',
    '5,11': 'down',
    '6,3': 'right',
    '6,4': 'right',
    '6,5': 'right',
    '6,6': 'right',
    '6,7': 'down',
    '6,8': 'down',
    '6,9': 'up',
    '6,10': 'down',
    '8,2': 'right',
    '8,3': 'up',
    '8,4': 'up',
    '8,6': 'right',
    '8,9': 'up',
    '8,10': 'down',
    '8,11': 'down',
    '9,2': 'up',
    '9,3': 'down',
    '9,9': 'down',
    '9,10': 'down',
    '10,2': 'down',
    '10,10': 'down',
    '11,2': 'right',
    '11,11': 'down',
    '12,4': 'right',
    '12,6': 'right',
    '12,10': 'right',
  },
  'medium-02': {
    '1,5': 'right',
    '1,7': 'right',
    '1,8': 'right',
    '2,1': 'up',
    '2,2': 'left',
    '2,11': 'down',
    '3,1': 'down',
    '3,3': 'left',
    '3,4': 'left',
    '3,9': 'right',
    '4,4': 'left',
    '4,5': 'down',
    '4,6': 'down',
    '4,8': 'right',
    '4,9': 'right',
    '5,4': 'up',
    '5,9': 'down',
    '6,4': 'right',
    '6,5': 'right',
    '6,6': 'right',
    '6,7': 'down',
    '6,8': 'up',
    '6,12': 'down',
    '7,1': 'down',
    '7,9': 'left',
    '8,4': 'right',
    '8,12': 'down',
    '9,1': 'down',
    '9,7': 'right',
    '10,3': 'left',
    '10,4': 'left',
    '11,1': 'down',
    '11,2': 'up',
    '11,3': 'left',
    '11,4': 'left',
    '11,9': 'right',
    '11,10': 'right',
    '11,12': 'down',
    '12,6': 'right',
    '12,8': 'right',
  },
  'medium-03': {
    '1,1': 'right',
    '1,5': 'right',
    '1,7': 'right',
    '1,11': 'right',
    '2,1': 'up',
    '2,2': 'right',
    '2,3': 'down',
    '2,4': 'down',
    '2,8': 'right',
    '2,9': 'down',
    '2,10': 'down',
    '2,12': 'down',
    '3,1': 'down',
    '3,2': 'up',
    '3,5': 'left',
    '3,11': 'left',
    '4,2': 'down',
    '4,5': 'left',
    '4,11': 'left',
    '5,5': 'down',
    '5,6': 'down',
    '5,7': 'down',
    '5,8': 'left',
    '5,11': 'down',
    '6,12': 'down',
    '7,1': 'down',
    '7,5': 'down',
    '7,8': 'left',
    '7,11': 'down',
    '8,2': 'down',
    '8,5': 'right',
    '8,6': 'right',
    '8,8': 'down',
    '8,12': 'down',
    '9,1': 'down',
    '9,5': 'left',
    '9,11': 'left',
    '9,12': 'left',
    '10,2': 'down',
    '10,5': 'left',
    '10,11': 'left',
    '11,2': 'left',
    '11,3': 'right',
    '11,5': 'right',
    '11,9': 'right',
    '11,11': 'down',
    '12,1': 'left',
    '12,4': 'right',
    '12,6': 'right',
    '12,10': 'right',
  },
  'medium-04': {
    '1,1': 'right',
    '1,2': 'down',
    '1,5': 'right',
    '1,6': 'right',
    '1,7': 'right',
    '1,8': 'right',
    '1,11': 'right',
    '1,12': 'right',
    '3,1': 'down',
    '3,3': 'left',
    '3,4': 'down',
    '3,8': 'left',
    '3,9': 'left',
    '3,10': 'down',
    '3,11': 'up',
    '3,12': 'left',
    '4,6': 'left',
    '4,7': 'left',
    '5,1': 'right',
    '5,2': 'right',
    '5,3': 'right',
    '5,4': 'right',
    '5,5': 'right',
    '5,8': 'right',
    '5,12': 'down',
    '6,7': 'right',
    '7,2': 'down',
    '7,6': 'up',
    '7,7': 'up',
    '7,8': 'down',
    '7,9': 'left',
    '7,10': 'left',
    '7,11': 'left',
    '7,12': 'left',
    '8,6': 'up',
    '8,7': 'up',
    '9,1': 'down',
    '9,3': 'right',
    '9,5': 'up',
    '9,6': 'up',
    '9,7': 'up',
    '9,8': 'right',
    '9,10': 'down',
    '10,6': 'left',
    '10,7': 'left',
    '11,2': 'left',
    '11,3': 'left',
    '11,4': 'left',
    '11,5': 'left',
    '11,8': 'left',
    '11,9': 'left',
    '11,10': 'left',
    '11,11': 'left',
    '11,12': 'down',
  },
  'medium-05': {
    '1,1': 'right',
    '1,2': 'down',
    '1,5': 'right',
    '1,7': 'right',
    '1,11': 'right',
    '2,1': 'up',
    '2,3': 'left',
    '2,5': 'left',
    '2,8': 'right',
    '2,10': 'right',
    '2,12': 'down',
    '3,1': 'down',
    '3,3': 'right',
    '3,9': 'right',
    '3,11': 'up',
    '4,4': 'right',
    '4,10': 'down',
    '5,5': 'right',
    '5,6': 'down',
    '5,7': 'down',
    '5,11': 'down',
    '6,3': 'up',
    '6,5': 'up',
    '6,8': 'left',
    '6,9': 'up',
    '6,12': 'down',
    '7,1': 'down',
    '7,4': 'up',
    '7,5': 'down',
    '7,8': 'left',
    '8,2': 'down',
    '8,5': 'left',
    '8,6': 'right',
    '8,8': 'down',
    '8,12': 'down',
    '9,1': 'down',
    '9,3': 'down',
    '9,6': 'left',
    '9,9': 'down',
    '10,2': 'right',
    '10,4': 'right',
    '10,10': 'down',
    '10,11': 'down',
    '11,1': 'right',
    '11,5': 'right',
    '12,1': 'left',
    '12,4': 'right',
    '12,6': 'right',
    '12,10': 'right',
  },
};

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

const easySet = { setId: 'beach', setTitle: 'Beach Set', rows: 16, columns: 16 };
const mediumSet = { setId: 'arcade', setTitle: 'Arcade Tests' };

const easyShapes: LevelShape[] = [
  {
    title: 'Level 1: Beach Ball',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'beach-ball',
    photoImageUrl: './level-art/level-01-ball.png',
    backgroundMode: 'light',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 2: Spiral Shell',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'spiral-shell',
    photoImageUrl: './level-art/level-02-spiral-shell.png',
    backgroundMode: 'light',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 3: Umbrella',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'umbrella',
    photoImageUrl: './level-art/level-03-umbrella.png',
    backgroundMode: 'dark',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 4: Sand Bucket',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'sand-bucket',
    photoImageUrl: './level-art/level-04-sand-bucket.png',
    backgroundMode: 'dark',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 5: Flip-Flops',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'flip-flops',
    photoImageUrl: './level-art/level-05-flip-flops.png',
    backgroundMode: 'light',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 6: Sunglasses',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'sunglasses',
    photoImageUrl: './level-art/level-06-sunglasses.png',
    backgroundMode: 'light',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 7: Popsicle',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'popsicle',
    photoImageUrl: './level-art/level-07-popsicle.png',
    backgroundMode: 'dark',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 8: Surfboard',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'surfboard',
    photoImageUrl: './level-art/level-08-surfboard.png',
    backgroundMode: 'dark',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 9: Sandcastle',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'sandcastle',
    photoImageUrl: './level-art/level-09-sandcastle.png',
    backgroundMode: 'light',
    cells: objectMask([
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
    ]),
  },
  {
    title: 'Level 10: Beach Cooler',
    difficultyLabel: 'Easy',
    ...easySet,
    theme: 'beach-cooler',
    photoImageUrl: './level-art/level-10-cooler.png',
    backgroundMode: 'dark',
    cells: objectMask([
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
    ]),
  },
];

const mediumShapes: LevelShape[] = [
  {
    title: 'Medium 1: Glaze Stack',
    difficultyLabel: 'Medium',
    ...mediumSet,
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
    ...mediumSet,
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
    ...mediumSet,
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
    ...mediumSet,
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
    ...mediumSet,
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
  const patternDirections = levelBuilderPatternDirections[id];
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
      direction:
        cell.direction ??
        patternDirections?.[`${cell.row},${cell.column}`] ??
        directionForEscape(cell.row, cell.column, rows, columns),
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
    setId: shape.setId,
    setTitle: shape.setTitle,
    photoImageUrl: shape.photoImageUrl,
    backgroundMode: shape.backgroundMode,
    powerUps: shape.powerUps ?? shape.difficultyLabel === 'Easy',
    startingInventory:
      shape.startingInventory ?? (shape.difficultyLabel === 'Easy' ? { hints: 1 } : undefined),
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

function objectMask(rows: string[]): Cell[] {
  const occupied = new Set<string>();
  rows.forEach((columns, row) => {
    [...columns].forEach((value, column) => {
      if (value === '#') occupied.add(`${row},${column}`);
    });
  });

  const directions = assignSolvableMaskDirections(rows.length, rows[0]?.length ?? 0, occupied);

  return rows.flatMap((columns, row) =>
    [...columns].flatMap((value, column) =>
      value === '#'
        ? [
            {
              row,
              column,
              direction: directions.get(`${row},${column}`) ?? directionForEscape(row, column, rows.length, columns.length),
            },
          ]
        : [],
    ),
  );
}

function assignSolvableMaskDirections(rows: number, columns: number, occupied: Set<string>): Map<string, Direction> {
  const active = new Set(occupied);
  const directions = new Map<string, Direction>();
  const originalSides = new Map<string, NonNullable<ReturnType<typeof exposedMaskSide>>>();

  for (const key of occupied) {
    const [row, column] = pointFromKey(key);
    const side = exposedMaskSide(row, column, occupied);
    if (side) originalSides.set(key, side);
  }

  while (active.size > 0) {
    const candidates = [...active]
      .map((key) => {
        const [row, column] = pointFromKey(key);
        const clearDirections = clearDirectionsForMask(row, column, rows, columns, active);
        return { key, row, column, clearDirections, score: maskCandidateScore(key, clearDirections, originalSides) };
      })
      .filter((candidate) => candidate.clearDirections.length > 0)
      .sort((left, right) => right.score - left.score || left.row - right.row || left.column - right.column);

    const candidate = candidates[0];
    if (!candidate) break;

    directions.set(
      candidate.key,
      chooseMaskDirection(candidate.key, candidate.row, candidate.column, rows, columns, candidate.clearDirections, originalSides),
    );
    active.delete(candidate.key);
  }

  return directions;
}

function maskCandidateScore(
  key: string,
  clearDirections: Direction[],
  originalSides: Map<string, NonNullable<ReturnType<typeof exposedMaskSide>>>,
): number {
  const [row, column] = pointFromKey(key);
  const side = originalSides.get(key);
  const fingerprint = row * 29 + column * 17;
  let score = fingerprint % 13;

  if (!side) return score;

  if (clearDirections.includes(inwardDirection(side)) && fingerprint % 2 === 0) score += 1000;
  if (maskSideDirections(side).some((direction) => clearDirections.includes(direction))) score += 80;
  if (clearDirections.includes(outwardDirection(side))) score += 40;

  return score;
}

function chooseMaskDirection(
  key: string,
  row: number,
  column: number,
  rows: number,
  columns: number,
  clearDirections: Direction[],
  originalSides: Map<string, NonNullable<ReturnType<typeof exposedMaskSide>>>,
): Direction {
  const side = originalSides.get(key);
  const fingerprint = row * 29 + column * 17;

  if (side) {
    const inward = inwardDirection(side);
    if (fingerprint % 2 === 0 && clearDirections.includes(inward)) return inward;

    const sideDirections = maskSideDirections(side).filter((direction) => clearDirections.includes(direction));
    if (sideDirections.length > 0 && fingerprint % 2 === 1) return sideDirections[fingerprint % sideDirections.length];

    const outward = outwardDirection(side);
    if (clearDirections.includes(outward)) return outward;
  }

  const preferred = directionForEscape(row, column, rows, columns);
  return clearDirections.includes(preferred) ? preferred : clearDirections[(fingerprint + key.length) % clearDirections.length];
}

function clearDirectionsForMask(
  row: number,
  column: number,
  rows: number,
  columns: number,
  active: Set<string>,
): Direction[] {
  return (['up', 'right', 'down', 'left'] as Direction[]).filter((direction) =>
    maskRayIsClear(row, column, direction, rows, columns, active),
  );
}

function maskRayIsClear(
  row: number,
  column: number,
  direction: Direction,
  rows: number,
  columns: number,
  active: Set<string>,
): boolean {
  const vector =
    direction === 'up'
      ? { row: -1, column: 0 }
      : direction === 'right'
        ? { row: 0, column: 1 }
        : direction === 'down'
          ? { row: 1, column: 0 }
          : { row: 0, column: -1 };
  let point = { row: row + vector.row, column: column + vector.column };

  while (point.row >= 0 && point.column >= 0 && point.row < rows && point.column < columns) {
    if (active.has(`${point.row},${point.column}`)) return false;
    point = { row: point.row + vector.row, column: point.column + vector.column };
  }

  return true;
}

function pointFromKey(key: string): [number, number] {
  return key.split(',').map(Number) as [number, number];
}

function exposedMaskSide(
  row: number,
  column: number,
  occupied: Set<string>,
): 'top' | 'right' | 'bottom' | 'left' | null {
  if (!occupied.has(`${row - 1},${column}`)) return 'top';
  if (!occupied.has(`${row},${column + 1}`)) return 'right';
  if (!occupied.has(`${row + 1},${column}`)) return 'bottom';
  if (!occupied.has(`${row},${column - 1}`)) return 'left';
  return null;
}

function outwardDirection(side: NonNullable<ReturnType<typeof exposedMaskSide>>): Direction {
  if (side === 'top') return 'up';
  if (side === 'right') return 'right';
  if (side === 'bottom') return 'down';
  return 'left';
}

function inwardDirection(side: NonNullable<ReturnType<typeof exposedMaskSide>>): Direction {
  if (side === 'top') return 'down';
  if (side === 'right') return 'left';
  if (side === 'bottom') return 'up';
  return 'right';
}

function maskSideDirections(side: NonNullable<ReturnType<typeof exposedMaskSide>>): Direction[] {
  if (side === 'top' || side === 'bottom') return ['left', 'right'];
  return ['up', 'down'];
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
  return rect(row, row, columnStart, columnEnd).map((cell) => ({
    ...cell,
    direction,
  }));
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
