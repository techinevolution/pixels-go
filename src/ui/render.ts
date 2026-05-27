import { directionColors, directionVector } from '../game/direction';
import type { CollectedReward, GameState, LevelDefinition, MoveResult, Tile } from '../game/types';
import type { CameraState } from './camera';
import { transformFor } from './camera';
import { findNearestElementWithinRadius } from './input';

const tileSize = 48;
const gap = 8;
const cellSize = tileSize + gap;
const tileExitDurationMs = 480;
const chainAttackForgivingRadius = 28;
const levelPhotoOverscan = 1.28;

export type HintOverlay = Extract<MoveResult, { kind: 'clear' | 'lucky' | 'shove-clear' }>;

export interface ChainAttackRenderState {
  active: boolean;
  chains: HintOverlay[];
  endsAt?: number | null;
}

export interface RenderUiState {
  hintOverlay: HintOverlay | null;
  chainAttack: ChainAttackRenderState;
  inputDebug?: InputDebugRenderState;
  endState?: 'clear' | 'lose' | null;
  endStateStartedAt?: number | null;
  hideComputedEndState?: boolean;
  eventStartedAt?: number | null;
  currentLevelIndex?: number;
  levels?: Pick<LevelDefinition, 'id' | 'title'>[];
  levelSelectOpen?: boolean;
  settingsOpen?: boolean;
  theme?: 'dark' | 'light';
}

export interface InputDebugRenderState {
  enabled: boolean;
  lines: string[];
}

export interface RenderCallbacks {
  onTilePress(tileId: string, traceId?: number): void;
  onBoardMiss?(point: { x: number; y: number }): void;
  onInputDebug?(message: string): void;
  onHintPress(): void;
  onChainAttackPress(): void;
  onResetPress?(): void;
  onLevelSelectPress?(): void;
  onLevelSelect?(index: number): void;
  onSettingsPress?(): void;
  onThemeToggle?(): void;
}

const emptyUiState: RenderUiState = {
  hintOverlay: null,
  chainAttack: { active: false, chains: [], endsAt: null },
  inputDebug: { enabled: false, lines: [] },
  endState: null,
  endStateStartedAt: null,
  hideComputedEndState: false,
  eventStartedAt: null,
  currentLevelIndex: 0,
  levels: [],
  levelSelectOpen: false,
  settingsOpen: false,
  theme: 'dark',
};

let nextInputTraceId = 1;
const activeTilePointerStarts = new Map<number, { tileId: string; traceId: number; x: number; y: number }>();

export function renderGame(
  root: HTMLElement,
  state: GameState,
  camera: CameraState,
  callbacks: RenderCallbacks,
  uiState: RenderUiState = emptyUiState,
): void {
  const markedTileIds = chainMarkedTileIds(uiState);
  const impactActive = isImpactEvent(state.lastEvent);
  const shellClass = ['game-shell', impactActive ? 'game-shell--impact' : ''].filter(Boolean).join(' ');
  const boardStageClass = ['board-stage', uiState.chainAttack.active ? 'board-stage--chain-attack' : '']
    .filter(Boolean)
    .join(' ');
  const currentLevelIndex = uiState.currentLevelIndex ?? 0;
  const levels = uiState.levels ?? [];
  const theme = uiState.theme ?? 'dark';
  const renderedEndState = uiState.endState ?? (uiState.hideComputedEndState ? null : endStateFor(state));
  const tilesDisabled = renderedEndState === 'lose' || (state.hearts !== 'infinite' && state.hearts <= 0);
  const impactAnimationDelay = uiState.eventStartedAt ? -Math.max(0, Date.now() - uiState.eventStartedAt) : 0;
  const boardWidth = state.level.columns * cellSize - gap;
  const boardHeight = state.level.rows * cellSize - gap;

  root.innerHTML = `
    <section class="${shellClass}" data-theme="${theme}">
      <header class="hud" aria-label="Game status">
        <div class="hud__brand">ARROW TILES</div>
        <button class="hud__reset" type="button" data-action="reset" aria-label="Reset level">↻</button>
        <button class="hud__level" type="button" data-action="level-select" aria-label="Select level">LEVEL ${currentLevelIndex + 1}</button>
        <button class="hud__settings" type="button" data-action="settings" aria-label="Settings">⚙</button>
        <div class="hud__hearts" aria-label="Hearts">${renderHearts(state)}</div>
        <div class="hud__streak">
          <span class="hud__streak-count">STREAK ${state.streak.count}</span>
          <div class="hud__meter" aria-label="Streak meter">
            <span style="width:${renderMeterWidth(state)}%"></span>
          </div>
        </div>
        ${renderPowerButtons(state)}
      </header>
      ${renderLevelSelect(levels, currentLevelIndex, uiState.levelSelectOpen)}
      ${renderSettings(uiState.settingsOpen, theme)}
      <section class="${boardStageClass}" aria-label="Puzzle board">
        <div class="board-frame">
          <div
            class="board"
            style="width:${boardWidth}px;height:${boardHeight}px;transform:${transformFor(camera)}"
          >
            ${renderPhotoReveal(renderedEndState, state, uiState.endStateStartedAt ?? null)}
            ${state.tiles.map((tile, index) => renderTile(tile, index, markedTileIds.has(tile.id), state, tilesDisabled, impactAnimationDelay)).join('')}
            ${renderHintOverlay(uiState.hintOverlay, state)}
            ${renderHeartBreak(state.lastEvent, state, impactAnimationDelay)}
            ${renderRewardBursts(state.lastEvent, state, uiState.eventStartedAt ?? null)}
            ${renderEvent(state.lastEvent, state, uiState.eventStartedAt ?? null)}
          </div>
        </div>
        ${renderHeartRestoreOverlay(state.lastEvent, uiState.eventStartedAt ?? null)}
        ${renderChainAttackOverlay(uiState.chainAttack)}
        ${renderEndBanner(renderedEndState, uiState.endStateStartedAt ?? null)}
      </section>
      ${renderInputDebug(uiState.inputDebug)}
    </section>
  `;

  const tileIdsByButton = new WeakMap<HTMLButtonElement, string>();
  const pointerHandledButtons = new WeakSet<HTMLButtonElement>();

  root.querySelectorAll<HTMLButtonElement>('[data-tile-index]').forEach((tile) => {
    const tileIndex = Number(tile.dataset.tileIndex);
    const tileId = state.tiles[tileIndex]?.id;
    if (tileId) tileIdsByButton.set(tile, tileId);
    if (tile.disabled) return;
    tile.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const traceId = nextInputTraceId;
      nextInputTraceId += 1;
      callbacks.onInputDebug?.(`#${traceId} depressed ${tileId ?? 'missing'} p${event.pointerId} ${pointLabel(event)}`);
      if (tileId) {
        activeTilePointerStarts.set(event.pointerId, { tileId, traceId, x: event.clientX, y: event.clientY });
      }
    });
    tile.addEventListener('pointerup', (event) => {
      const start = activeTilePointerStarts.get(event.pointerId);
      activeTilePointerStarts.delete(event.pointerId);
      if (!start) {
        callbacks.onInputDebug?.(`tile release ignored no-depression ${tileId ?? 'missing'} p${event.pointerId} ${pointLabel(event)}`);
        return;
      }
      if (!isTileReleaseTap(start, { x: event.clientX, y: event.clientY })) {
        callbacks.onInputDebug?.(`#${start.traceId} release ignored moved ${start.tileId} ${distanceLabel(start, event)}`);
        return;
      }

      callbacks.onInputDebug?.(`#${start.traceId} release launch-attempt tile ${start.tileId} ${distanceLabel(start, event)}`);
      pointerHandledButtons.add(tile);
      pressTileId(start.tileId, callbacks, start.traceId);
    });
    tile.addEventListener('pointercancel', (event) => {
      callbacks.onInputDebug?.(`tile pointercancel ${tileId ?? 'missing'}`);
      activeTilePointerStarts.delete(event.pointerId);
    });
    tile.addEventListener('click', () => {
      if (pointerHandledButtons.has(tile)) {
        pointerHandledButtons.delete(tile);
        callbacks.onInputDebug?.(`tile click suppressed ${tileId ?? 'missing'}`);
        return;
      }

      const traceId = nextInputTraceId;
      nextInputTraceId += 1;
      callbacks.onInputDebug?.(`#${traceId} click fallback launch-attempt ${tileId ?? 'missing'}`);
      pressTileButton(tile, tileIdsByButton, callbacks, traceId);
    });
  });
  const boardStage = root.querySelector<HTMLElement>('.board-stage');
  boardStage?.addEventListener('pointerup', (event) => {
    const start = activeTilePointerStarts.get(event.pointerId);
    if (!start) return;

    activeTilePointerStarts.delete(event.pointerId);
    if (!isTileReleaseTap(start, { x: event.clientX, y: event.clientY })) {
      callbacks.onInputDebug?.(`#${start.traceId} stage release ignored moved ${distanceLabel(start, event)}`);
      return;
    }

    callbacks.onInputDebug?.(`#${start.traceId} stage release launch-attempt ${start.tileId} ${distanceLabel(start, event)}`);
    pressTileId(start.tileId, callbacks, start.traceId);
  });
  boardStage?.addEventListener('pointercancel', (event) => {
    activeTilePointerStarts.delete(event.pointerId);
  });
  boardStage?.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-tile-index]')) return;

    const tile = tileButtonFromPoint(event.clientX, event.clientY, tileIdsByButton);
    if (tile) {
      pressTileButton(tile, tileIdsByButton, callbacks);
      return;
    }

    if (!uiState.chainAttack.active) return;

    const forgivingTile = findNearestElementWithinRadius(
      root.querySelectorAll<HTMLButtonElement>('.tile--chain-marked:not([disabled])'),
      { x: event.clientX, y: event.clientY },
      chainAttackForgivingRadius,
    );
    if (forgivingTile) {
      pressTileButton(forgivingTile, tileIdsByButton, callbacks);
      return;
    }

    const point = boardPointFromClientPoint(root, event.clientX, event.clientY);
    if (point) callbacks.onBoardMiss?.(point);
  });
  root.querySelector<HTMLButtonElement>('[data-action="hint"]')?.addEventListener('click', callbacks.onHintPress);
  root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.addEventListener('click', callbacks.onChainAttackPress);
  root.querySelectorAll<HTMLButtonElement>('[data-action="reset"]').forEach((button) => {
    button.addEventListener('click', () => {
      callbacks.onResetPress?.();
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-action="level-select"]').forEach((button) => {
    button.addEventListener('click', () => {
      callbacks.onLevelSelectPress?.();
    });
  });
  root.querySelector<HTMLButtonElement>('[data-action="settings"]')?.addEventListener('click', () => {
    callbacks.onSettingsPress?.();
  });
  root.querySelector<HTMLButtonElement>('[data-action="theme-toggle"]')?.addEventListener('click', () => {
    callbacks.onThemeToggle?.();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-level-index]').forEach((button) => {
    button.addEventListener('click', () => {
      callbacks.onLevelSelect?.(Number(button.dataset.levelIndex));
    });
  });
}

function boardPointFromClientPoint(root: HTMLElement, clientX: number, clientY: number): { x: number; y: number } | null {
  const board = root.querySelector<HTMLElement>('.board');
  if (!board) return null;

  const rect = board.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const boardWidth = Number.parseFloat(board.style.width) || rect.width;
  const boardHeight = Number.parseFloat(board.style.height) || rect.height;

  return {
    x: (clientX - rect.left) * (boardWidth / rect.width),
    y: (clientY - rect.top) * (boardHeight / rect.height),
  };
}

function pressTileButton(
  tile: HTMLButtonElement,
  tileIdsByButton: WeakMap<HTMLButtonElement, string>,
  callbacks: RenderCallbacks,
  traceId?: number,
): void {
  if (tile.disabled) {
    callbacks.onInputDebug?.(`${traceLabel(traceId)}launch failed disabled tile`);
    return;
  }

  const tileId = tileIdsByButton.get(tile);
  if (tileId) {
    callbacks.onTilePress(tileId, traceId);
    return;
  }

  callbacks.onInputDebug?.(`${traceLabel(traceId)}launch failed missing tile id`);
}

function pressTileId(tileId: string, callbacks: RenderCallbacks, traceId?: number): void {
  callbacks.onTilePress(tileId, traceId);
}

function isTileReleaseTap(start: { x: number; y: number }, end: { x: number; y: number }): boolean {
  return Math.hypot(end.x - start.x, end.y - start.y) <= 56;
}

function pointLabel(event: { clientX: number; clientY: number }): string {
  return `${Math.round(event.clientX)},${Math.round(event.clientY)}`;
}

function distanceLabel(start: { x: number; y: number }, end: { clientX: number; clientY: number }): string {
  return `d${Math.round(Math.hypot(end.clientX - start.x, end.clientY - start.y))}`;
}

function traceLabel(traceId?: number): string {
  return traceId ? `#${traceId} ` : '';
}

function tileButtonFromPoint(
  clientX: number,
  clientY: number,
  tileIdsByButton: WeakMap<HTMLButtonElement, string>,
): HTMLButtonElement | null {
  const elements = document.elementsFromPoint?.(clientX, clientY) ?? [];

  for (const element of elements) {
    if (!(element instanceof Element)) continue;

    const tile = element.closest<HTMLButtonElement>('[data-tile-index]');
    if (tile && !tile.disabled && tileIdsByButton.has(tile)) return tile;
  }

  return null;
}

export function renderCamera(root: HTMLElement, camera: CameraState): void {
  const board = root.querySelector<HTMLElement>('.board');
  if (board) board.style.transform = transformFor(camera);
}

export function renderInputDebugPanel(root: HTMLElement, debug?: InputDebugRenderState): void {
  const existing = root.querySelector<HTMLElement>('.input-debug');
  const nextMarkup = renderInputDebug(debug);

  if (existing) {
    if (nextMarkup) {
      existing.outerHTML = nextMarkup;
    } else {
      existing.remove();
    }
    return;
  }

  if (!nextMarkup) return;
  root.querySelector('.game-shell')?.insertAdjacentHTML('beforeend', nextMarkup);
}

function renderMeterWidth(state: GameState): number {
  if (state.streak.threshold <= 0) return 0;
  return Math.round((state.streak.meter / state.streak.threshold) * 100);
}

function renderHearts(state: GameState): string {
  if (state.hearts === 'infinite') return '<span class="heart">♥</span><span class="heart">∞</span>';

  const hearts = state.hearts;
  const restoredIndex = restoredHeartIndex(state);
  return Array.from({ length: state.maxHearts }, (_, index) =>
    index < hearts
      ? `<span class="heart${index === restoredIndex ? ' heart--restored' : ''}">♥</span>`
      : '<span class="heart heart--empty">♡</span>',
  ).join('');
}

function renderPowerButtons(state: GameState): string {
  if (state.level.powerUps === false && state.inventory.hints === 0 && state.inventory.chainAttacks === 0) return '';

  return `
    <button class="hud__hint" type="button" data-action="hint" aria-label="Use hint">! ${state.inventory.hints}</button>
    <button class="hud__chain" type="button" data-action="chain" aria-label="Use Chain Attack">CHAIN ${state.inventory.chainAttacks}</button>
  `;
}

function renderTile(
  tile: Tile,
  index: number,
  chainMarked: boolean,
  state: GameState,
  tilesDisabled = false,
  impactAnimationDelay = 0,
): string {
  if (tile.status === 'removed') return '';

  const left = tile.column * cellSize;
  const top = tile.row * cellSize;
  const exitOffset = exitOffsetFor(tile, state);
  const exitDelay = exitDelayFor(tile);
  const collisionMotion = collisionMotionFor(tile, state);
  const classes = [
    'tile',
    `tile--${tile.direction}`,
    tile.status === 'exiting' ? 'tile--exiting' : '',
    collisionMotion?.className ?? '',
    tile.charged ? 'tile--charged' : '',
    chainMarked ? 'tile--chain-marked' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const disabled = tile.status !== 'active' || tilesDisabled ? ' disabled aria-disabled="true"' : '';

  const tileColor = tile.paletteColor ?? '#f4dfb8';
  const photoFrame = levelPhotoFrameFor(state.level);
  const photoX = photoFrame.imageLeft - tile.column * cellSize;
  const photoY = photoFrame.imageTop - tile.row * cellSize;
  const tilePhoto = state.level.photoImageUrl ? `--tile-photo:url('${state.level.photoImageUrl}');` : '';

  return `<button class="${classes}" data-tile-index="${index}" data-row="${tile.row}" data-column="${tile.column}" data-direction="${tile.direction}" type="button"${disabled} style="left:${left}px;top:${top}px;--tile-fill:${tileColor};${tilePhoto}--tile-photo-width:${photoFrame.imageSize}px;--tile-photo-height:${photoFrame.imageSize}px;--tile-photo-x:${photoX}px;--tile-photo-y:${photoY}px;--arrow:${directionColors[tile.direction]};--exit-x:${exitOffset.x}px;--exit-y:${exitOffset.y}px;--exit-delay:${exitDelay}ms;--exit-duration:${tileExitDurationMs}ms;--bump-x:${collisionMotion?.x ?? 0}px;--bump-y:${collisionMotion?.y ?? 0}px${collisionMotion ? `;animation-delay:${impactAnimationDelay}ms` : ''}"><span>${arrowGlyph(tile.direction)}</span></button>`;
}

function levelPhotoFrameFor(level: LevelDefinition): {
  boundsLeft: number;
  boundsTop: number;
  boundsWidth: number;
  boundsHeight: number;
  imageLeft: number;
  imageTop: number;
  imageSize: number;
} {
  if (level.tiles.length === 0) {
    const boardWidth = level.columns * cellSize - gap;
    const boardHeight = level.rows * cellSize - gap;
    const imageSize = Math.round(Math.max(boardWidth, boardHeight) * levelPhotoOverscan);
    return {
      boundsLeft: 0,
      boundsTop: 0,
      boundsWidth: boardWidth,
      boundsHeight: boardHeight,
      imageLeft: Math.round((boardWidth - imageSize) / 2),
      imageTop: Math.round((boardHeight - imageSize) / 2),
      imageSize,
    };
  }

  const minColumn = Math.min(...level.tiles.map((tile) => tile.column));
  const maxColumn = Math.max(...level.tiles.map((tile) => tile.column));
  const minRow = Math.min(...level.tiles.map((tile) => tile.row));
  const maxRow = Math.max(...level.tiles.map((tile) => tile.row));
  const boundsLeft = minColumn * cellSize;
  const boundsTop = minRow * cellSize;
  const boundsWidth = (maxColumn - minColumn) * cellSize + tileSize;
  const boundsHeight = (maxRow - minRow) * cellSize + tileSize;
  const imageSize = Math.round(Math.max(boundsWidth, boundsHeight) * levelPhotoOverscan);
  const centerX = boundsLeft + boundsWidth / 2;
  const centerY = boundsTop + boundsHeight / 2;

  return {
    boundsLeft,
    boundsTop,
    boundsWidth,
    boundsHeight,
    imageLeft: Math.round(centerX - imageSize / 2),
    imageTop: Math.round(centerY - imageSize / 2),
    imageSize,
  };
}

function collisionMotionFor(tile: Tile, state: GameState): { className: string; x: number; y: number } | null {
  const event = state.lastEvent;
  if (!event || (event.kind !== 'bad-collision' && event.kind !== 'shove-heartbreak')) return null;

  const sourceTile = state.tiles.find((item) => item.id === event.tileIds[0]);
  if (!sourceTile) return null;

  const vector = directionVector(sourceTile.direction);
  if (event.tileIds.includes(tile.id)) {
    return { className: 'tile--collision-mover', x: vector.column * 18, y: vector.row * 18 };
  }

  if (tile.id === event.hitTileId) {
    return { className: 'tile--collision-hit', x: vector.column * 8, y: vector.row * 8 };
  }

  return null;
}

function exitDelayFor(tile: Tile): number {
  if (tile.status !== 'exiting' || !tile.exitStartedAt) return 0;

  return -Math.min(tileExitDurationMs, Math.max(0, Date.now() - tile.exitStartedAt));
}

function exitOffsetFor(tile: Tile, state: GameState): { x: number; y: number } {
  const driftPadding = 80;
  const groupTiles = tile.exitGroupId
    ? state.tiles.filter((item) => item.exitGroupId === tile.exitGroupId && item.direction === tile.direction)
    : [];

  if (groupTiles.length > 1) {
    const rows = groupTiles.map((item) => item.row);
    const columns = groupTiles.map((item) => item.column);

    if (tile.direction === 'up') {
      return { x: 0, y: -(Math.max(...rows) + 1) * cellSize - driftPadding };
    }

    if (tile.direction === 'right') {
      return { x: (state.level.columns - Math.min(...columns)) * cellSize + driftPadding, y: 0 };
    }

    if (tile.direction === 'down') {
      return { x: 0, y: (state.level.rows - Math.min(...rows)) * cellSize + driftPadding };
    }

    return { x: -(Math.max(...columns) + 1) * cellSize - driftPadding, y: 0 };
  }

  if (tile.direction === 'up') {
    return { x: 0, y: -(tile.row + 1) * cellSize - driftPadding };
  }

  if (tile.direction === 'right') {
    return { x: (state.level.columns - tile.column) * cellSize + driftPadding, y: 0 };
  }

  if (tile.direction === 'down') {
    return { x: 0, y: (state.level.rows - tile.row) * cellSize + driftPadding };
  }

  return { x: -(tile.column + 1) * cellSize - driftPadding, y: 0 };
}

function renderHintOverlay(hint: HintOverlay | null, state: GameState): string {
  if (!hint) return '';

  const markers = hint.tileIds
    .map((tileId, index) => {
      const tile = state.tiles.find((item) => item.id === tileId);
      if (!tile) return '';

      const left = tile.column * cellSize + tileSize / 2;
      const top = tile.row * cellSize + tileSize / 2;
      const classes = ['hint-marker', index === 0 ? 'hint-marker--primary' : ''].filter(Boolean).join(' ');

      return `<span class="${classes}" style="left:${left}px;top:${top}px">${arrowGlyph(tile.direction)}</span>`;
    })
    .join('');

  return `<div class="hint-overlay" aria-label="Hint recommendation">${markers}</div>`;
}

function renderChainAttackOverlay(chainAttack: ChainAttackRenderState): string {
  if (!chainAttack.active) return '';

  return `
    <div class="chain-attack-overlay">
      <strong>CHAIN ATTACK</strong>
      <span>CLICK THOSE CHAINS!</span>
    </div>
  `;
}

function renderPhotoReveal(endState: 'clear' | 'lose' | null, state: GameState, startedAt: number | null): string {
  if (endState !== 'clear' || !state.level.photoImageUrl) return '';

  const frame = levelPhotoFrameFor(state.level);
  const pieces = 8;
  const pieceWidth = frame.boundsWidth / pieces;
  const pieceHeight = frame.boundsHeight / pieces;
  const animationDelay = startedAt ? -Math.max(0, Date.now() - startedAt) : 0;
  const tiles = Array.from({ length: pieces * pieces }, (_, index) => {
    const column = index % pieces;
    const row = Math.floor(index / pieces);
    const delay = (pieces - row - 1) * 42 + column * 12;

    return `<span class="photo-reveal__piece" style="left:${column * pieceWidth}px;top:${row * pieceHeight}px;width:${pieceWidth}px;height:${pieceHeight}px;background-image:url('${state.level.photoImageUrl}');background-size:${frame.boundsWidth}px ${frame.boundsHeight}px;background-position:${-column * pieceWidth}px ${-row * pieceHeight}px;--piece-delay:${delay}ms;animation-delay:${animationDelay + delay}ms"></span>`;
  }).join('');

  return `<div class="photo-reveal" aria-hidden="true" style="left:${frame.boundsLeft}px;top:${frame.boundsTop}px;width:${frame.boundsWidth}px;height:${frame.boundsHeight}px">${tiles}<span class="photo-reveal__full" style="background-image:url('${state.level.photoImageUrl}');animation-delay:${animationDelay + 620}ms"></span></div>`;
}

function renderEndBanner(endState: 'clear' | 'lose' | null, startedAt: number | null): string {
  if (!endState) return '';

  const label = endState === 'clear' ? 'LEVEL CLEAR' : 'TRY AGAIN';
  const className = endState === 'clear' ? 'end-banner--clear' : 'end-banner--lose';
  const animationDelay = startedAt ? -Math.max(0, Date.now() - startedAt) : 0;

  return `<div class="end-banner ${className}" role="status" style="animation-delay:${animationDelay}ms">${label}</div>`;
}

function renderLevelSelect(
  levels: Pick<LevelDefinition, 'id' | 'title'>[],
  currentLevelIndex: number,
  open = false,
): string {
  if (!open || levels.length === 0) return '';

  const buttons = levels
    .map((level, index) => {
      const active = index === currentLevelIndex ? ' level-select__button--active' : '';
      return `<button class="level-select__button${active}" type="button" data-level-index="${index}">LEVEL ${index + 1}<span>${level.title}</span></button>`;
    })
    .join('');

  return `<section class="level-select" aria-label="Level selection">${buttons}</section>`;
}

function renderSettings(open = false, theme: 'dark' | 'light' = 'dark'): string {
  if (!open) return '';

  const nextTheme = theme === 'dark' ? 'LIGHT' : 'DARK';

  return `
    <section class="settings-panel" aria-label="Settings menu">
      <button type="button" data-action="reset">RESET MAP</button>
      <button type="button" data-action="level-select">SELECT LEVEL</button>
      <button type="button" data-action="theme-toggle">${nextTheme} MODE</button>
    </section>
  `;
}

function renderInputDebug(debug?: InputDebugRenderState): string {
  if (!debug?.enabled) return '';

  const lines = debug.lines.length > 0 ? debug.lines.slice(-12) : ['waiting for input...'];

  return `
    <aside class="input-debug" aria-label="Input debug">
      <div class="input-debug__header">
        <strong>INPUT DEBUG</strong>
        <button type="button" data-action="save-input-debug">SAVE LOG</button>
      </div>
      <em>Saved in this browser. Use SAVE LOG after the bug happens.</em>
      ${lines.map((line) => `<span>${escapeHtml(line)}</span>`).join('')}
    </aside>
  `;
}

function arrowGlyph(direction: Tile['direction']): string {
  return { up: '▲', right: '▶', down: '▼', left: '◀' }[direction];
}

function renderEvent(event: MoveResult | null, state: GameState, startedAt: number | null): string {
  if (!event) return '';

  const label = eventLabel(event);
  if (!label) return '';

  const anchor = eventAnchorForPop(event, state);
  const modifier = event.kind === 'lucky' ? 'lucky' : 'break';
  const animationDelay = startedAt ? -Math.max(0, Date.now() - startedAt) : 0;

  return `<div class="event-pop event-pop--${modifier}" style="left:${anchor.x}px;top:${anchor.y}px;animation-delay:${animationDelay}ms">${label}</div>`;
}

function renderHeartBreak(event: MoveResult | null, state: GameState, impactAnimationDelay = 0): string {
  if (!isImpactEvent(event)) return '';

  const anchor = impactAnchorFor(event, state);

  return `
    <div class="heart-break" aria-label="Heart broken" style="left:${anchor.x}px;top:${anchor.y + 58}px;pointer-events:none;animation-delay:${impactAnimationDelay}ms">
      <span class="heart-break__half heart-break__half--left">♥</span>
      <span class="heart-break__half heart-break__half--right">♥</span>
    </div>
  `;
}

function renderRewardBursts(event: MoveResult | null, state: GameState, startedAt: number | null): string {
  if (!event || !('rewards' in event) || !event.rewards || event.rewards.length === 0) return '';

  const animationDelay = startedAt ? -Math.max(0, Date.now() - startedAt) : 0;

  return event.rewards
    .filter((reward) => reward.grantedPowerUp !== 'heart')
    .map((reward) => {
      const tile = state.tiles.find((item) => item.id === reward.tileId);
      const anchor = tile
        ? { x: tile.column * cellSize + tileSize / 2, y: tile.row * cellSize + tileSize / 2 }
        : findEventAnchor(state, event.tileIds);

      return `<div class="reward-badge reward-burst reward-badge--${reward.grantedPowerUp} reward-burst--${reward.grantedPowerUp}" style="left:${anchor.x}px;top:${anchor.y}px;animation-delay:${animationDelay}ms">${rewardLabel(reward)}</div>`;
    })
    .join('');
}

function renderHeartRestoreOverlay(event: MoveResult | null, startedAt: number | null): string {
  if (!hasRestoredHeartReward(event)) return '';

  const animationDelay = startedAt ? -Math.max(0, Date.now() - startedAt) : 0;

  return `
    <div class="heart-restore" aria-label="Heart restored" style="--restore-delay:${animationDelay}ms">
      <div class="heart-restore__scene">
        <span class="heart-restore__half heart-restore__half--left">♥</span>
        <span class="heart-restore__half heart-restore__half--right">♥</span>
        <span class="heart-restore__whole">♥</span>
        <strong>RESTORED!</strong>
      </div>
    </div>
  `;
}

function isImpactEvent(
  event: MoveResult | null,
): event is Extract<MoveResult, { kind: 'bad-collision' | 'shove-heartbreak' | 'chain-miss' }> {
  return event?.kind === 'bad-collision' || event?.kind === 'shove-heartbreak' || event?.kind === 'chain-miss';
}

function hasRestoredHeartReward(event: MoveResult | null): boolean {
  return Boolean(
    event &&
      'rewards' in event &&
      event.rewards?.some((reward) => reward.grantedPowerUp === 'heart'),
  );
}

function restoredHeartIndex(state: GameState): number | null {
  if (state.hearts === 'infinite') return null;
  if (!hasRestoredHeartReward(state.lastEvent)) return null;

  return Math.max(0, Math.min(state.maxHearts - 1, state.hearts - 1));
}

function eventLabel(event: MoveResult): string {
  if (event.kind === 'lucky') return 'LUCKY!';
  if (event.kind === 'bad-collision') return 'CLACK!';
  if (event.kind === 'shove-heartbreak') return 'CLACK!';
  if (event.kind === 'chain-miss') return 'CLACK!';
  return '';
}

function eventAnchorForPop(event: MoveResult, state: GameState): { x: number; y: number } {
  const anchor = event.kind === 'chain-miss'
    ? event.point
    : findEventAnchor(state, 'tileIds' in event ? event.tileIds : [event.tileId]);

  if (!isImpactEvent(event)) return anchor;

  return {
    x: anchor.x,
    y: anchor.y - 22,
  };
}

function rewardLabel(reward: CollectedReward): string {
  if (reward.grantedPowerUp === 'heart') return 'HEART +1';
  if (reward.grantedPowerUp === 'hint') return 'HINT +1';
  return 'CHAIN +1';
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    if (character === '&') return '&amp;';
    if (character === '<') return '&lt;';
    if (character === '>') return '&gt;';
    if (character === '"') return '&quot;';
    return '&#39;';
  });
}

function impactAnchorFor(
  event: Extract<MoveResult, { kind: 'bad-collision' | 'shove-heartbreak' | 'chain-miss' }>,
  state: GameState,
): { x: number; y: number } {
  if (event.kind === 'chain-miss') return event.point;

  return findEventAnchor(state, [...event.tileIds, event.hitTileId]);
}

function findEventAnchor(state: GameState, tileIds: string[]): { x: number; y: number } {
  const tiles = state.tiles.filter((tile) => tileIds.includes(tile.id));
  if (tiles.length === 0) {
    return {
      x: (state.level.columns * cellSize - gap) / 2,
      y: (state.level.rows * cellSize - gap) / 2,
    };
  }

  return {
    x: tiles.reduce((sum, tile) => sum + tile.column * cellSize + tileSize / 2, 0) / tiles.length,
    y: tiles.reduce((sum, tile) => sum + tile.row * cellSize + tileSize / 2, 0) / tiles.length - 42,
  };
}

function chainMarkedTileIds(uiState: RenderUiState): Set<string> {
  if (!uiState.chainAttack.active) return new Set();

  return new Set(uiState.chainAttack.chains.flatMap((chain) => chain.tileIds));
}

function endStateFor(state: GameState): 'clear' | 'lose' | null {
  if (state.hearts !== 'infinite' && state.hearts <= 0) return 'lose';
  if (state.tiles.length > 0 && state.tiles.every((tile) => tile.status === 'removed')) return 'clear';
  return null;
}
