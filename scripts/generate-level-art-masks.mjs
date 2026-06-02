import { inflateSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const gridSize = 16;
const alphaThreshold = 24;
const coverageThreshold = 0.62;

const beachArt = [
  ['level-01', 'level-01-ball.png'],
  ['level-02', 'level-02-spiral-shell.png'],
  ['level-03', 'level-03-umbrella.png'],
  ['level-04', 'level-04-sand-bucket.png'],
  ['level-05', 'level-05-flip-flops.png'],
  ['level-06', 'level-06-sunglasses.png'],
  ['level-07', 'level-07-popsicle.png'],
  ['level-08', 'level-08-surfboard.png'],
  ['level-09', 'level-09-sandcastle.png'],
  ['level-10', 'level-10-cooler.png'],
];

const masks = Object.fromEntries(
  beachArt.map(([levelId, filename]) => [
    levelId,
    maskForPng(resolve(root, 'public', 'level-art', filename)),
  ]),
);
const maskOverrides = {
  // Curated in the visual mask editor so the 16x16 gameplay silhouettes read
  // better than the literal alpha samples.
  'level-01': [
    '................',
    '......#####.....',
    '....#########...',
    '...###########..',
    '..############..',
    '..#############.',
    '..#############.',
    '..#############.',
    '..#############.',
    '..#############.',
    '..#############.',
    '...###########..',
    '....#########...',
    '.....#######....',
    '.......###......',
    '................',
  ],
  'level-02': [
    '................',
    '................',
    '....######......',
    '..#########.....',
    '.###########....',
    '.#############..',
    '.#############..',
    '###############.',
    '###############.',
    '.###############',
    '.###############',
    '.###############',
    '..#############.',
    '....#####..###..',
    '................',
    '................',
  ],
  'level-03': [
    '................',
    '.......##.......',
    '....#######.....',
    '...##########...',
    '..############..',
    '.##############.',
    '###############.',
    '###############.',
    '.##############.',
    '...##########...',
    '......######....',
    '........#.......',
    '........#.......',
    '........#.......',
    '........#.......',
    '................',
  ],
  'level-04': [
    '................',
    '......##........',
    '....######......',
    '...########.....',
    '..############..',
    '..############..',
    '.#############..',
    '.#############..',
    '.#############..',
    '.##############.',
    '..##############',
    '...#############',
    '...#############',
    '....######.#####',
    '................',
    '................',
  ],
  'level-05': [
    '................',
    '...####..####...',
    '..############..',
    '..############..',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '..#############.',
    '..############..',
    '..############..',
    '..############..',
    '..#####..#####..',
    '...####..####...',
    '................',
  ],
  'level-06': [
    '................',
    '................',
    '................',
    '................',
    '................',
    '..###......###..',
    '.######..######.',
    '.##############.',
    '.##############.',
    '.##############.',
    '..#####..#####..',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  'level-07': [
    '................',
    '......####......',
    '.....######.....',
    '....########....',
    '...##########...',
    '...##########...',
    '...##########...',
    '...##########...',
    '...##########...',
    '...##########...',
    '....#########...',
    '......#####.....',
    '......###.......',
    '......###.......',
    '.......##.......',
    '................',
  ],
  'level-08': [
    '................',
    '......###.......',
    '.....#####......',
    '.....######.....',
    '....#######.....',
    '....########....',
    '....########....',
    '....########....',
    '....########....',
    '....########....',
    '....########....',
    '....#######.....',
    '.....######.....',
    '.....#####......',
    '......####......',
    '................',
  ],
  'level-09': [
    '.......##.......',
    '.......####.....',
    '.......####.....',
    '.......##.......',
    '......####......',
    '..##.######.#...',
    '..############..',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '..############..',
    '................',
  ],
  'level-10': [
    '................',
    '...########.....',
    '..############..',
    '..##........##..',
    '..############..',
    '..############..',
    '..############..',
    '..############..',
    '..############..',
    '..############..',
    '..############..',
    '..############..',
    '..############..',
    '..###########...',
    '........####....',
    '................',
  ],
};
Object.assign(masks, maskOverrides);

const output = `// Generated by scripts/generate-level-art-masks.mjs.
// Edit the level-art PNGs, then rerun the script instead of hand-editing these masks.

export const beachLevelArtMasks = ${JSON.stringify(masks, null, 2)} as const;
`;

writeFileSync(resolve(root, 'src', 'game', 'levelArtMasks.ts'), output);

function maskForPng(path) {
  const image = readPng(path);
  const bounds = alphaBounds(image);
  const mask = [];

  for (let row = 0; row < gridSize; row += 1) {
    let line = '';

    for (let column = 0; column < gridSize; column += 1) {
      const coverage = alphaCoverage(image, bounds, row, column);
      line += coverage >= coverageThreshold ? '#' : '.';
    }

    mask.push(line);
  }

  return trimNoise(fillSmallGaps(mask));
}

function readPng(path) {
  const bytes = readFileSync(path);
  const expectedSignature = '89504e470d0a1a0a';
  if (bytes.subarray(0, 8).toString('hex') !== expectedSignature) {
    throw new Error(`${path} is not a PNG file`);
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString('ascii');
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (bitDepth !== 8 || colorType !== 6) {
    throw new Error(`${path} must be an 8-bit RGBA PNG; got bit depth ${bitDepth}, color type ${colorType}`);
  }

  const compressed = Buffer.concat(idatChunks);
  const inflated = inflateSync(compressed);
  const bytesPerPixel = 4;
  const stride = width * bytesPerPixel;
  const pixels = Buffer.alloc(height * stride);
  let readOffset = 0;

  for (let row = 0; row < height; row += 1) {
    const filter = inflated[readOffset];
    readOffset += 1;
    const scanline = inflated.subarray(readOffset, readOffset + stride);
    readOffset += stride;
    const previous = row === 0 ? null : pixels.subarray((row - 1) * stride, row * stride);
    const output = pixels.subarray(row * stride, (row + 1) * stride);
    unfilterScanline(filter, scanline, output, previous, bytesPerPixel);
  }

  return { width, height, pixels };
}

function unfilterScanline(filter, scanline, output, previous, bytesPerPixel) {
  for (let index = 0; index < scanline.length; index += 1) {
    const left = index >= bytesPerPixel ? output[index - bytesPerPixel] : 0;
    const up = previous ? previous[index] : 0;
    const upLeft = previous && index >= bytesPerPixel ? previous[index - bytesPerPixel] : 0;

    if (filter === 0) output[index] = scanline[index];
    else if (filter === 1) output[index] = (scanline[index] + left) & 0xff;
    else if (filter === 2) output[index] = (scanline[index] + up) & 0xff;
    else if (filter === 3) output[index] = (scanline[index] + Math.floor((left + up) / 2)) & 0xff;
    else if (filter === 4) output[index] = (scanline[index] + paeth(left, up, upLeft)) & 0xff;
    else throw new Error(`Unsupported PNG filter ${filter}`);
  }
}

function paeth(left, up, upLeft) {
  const estimate = left + up - upLeft;
  const leftDistance = Math.abs(estimate - left);
  const upDistance = Math.abs(estimate - up);
  const upLeftDistance = Math.abs(estimate - upLeft);

  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) return left;
  if (upDistance <= upLeftDistance) return up;
  return upLeft;
}

function alphaBounds(image) {
  let minX = image.width;
  let minY = image.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (alphaAt(image, x, y) <= alphaThreshold) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (maxX < 0 || maxY < 0) throw new Error('PNG has no visible pixels');
  return { minX, minY, maxX, maxY };
}

function alphaCoverage(image, bounds, row, column) {
  const x0 = Math.floor(bounds.minX + ((bounds.maxX - bounds.minX + 1) * column) / gridSize);
  const x1 = Math.floor(bounds.minX + ((bounds.maxX - bounds.minX + 1) * (column + 1)) / gridSize);
  const y0 = Math.floor(bounds.minY + ((bounds.maxY - bounds.minY + 1) * row) / gridSize);
  const y1 = Math.floor(bounds.minY + ((bounds.maxY - bounds.minY + 1) * (row + 1)) / gridSize);
  let visible = 0;
  let total = 0;

  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      total += 1;
      if (alphaAt(image, x, y) > alphaThreshold) visible += 1;
    }
  }

  return total === 0 ? 0 : visible / total;
}

function alphaAt(image, x, y) {
  return image.pixels[(y * image.width + x) * 4 + 3];
}

function fillSmallGaps(mask) {
  return mask.map((line) => line.replace(/#\.#/g, '###').replace(/##\.##/g, '#####'));
}

function trimNoise(mask) {
  return mask.map((line, row) =>
    [...line]
      .map((value, column) => {
        if (value === '#') return '#';
        const neighbors = [
          mask[row - 1]?.[column],
          mask[row + 1]?.[column],
          mask[row]?.[column - 1],
          mask[row]?.[column + 1],
        ].filter((neighbor) => neighbor === '#').length;
        return neighbors >= 3 ? '#' : '.';
      })
      .join(''),
  );
}
