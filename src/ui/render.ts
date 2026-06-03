import { directionColors, directionVector } from '../game/direction';
import type { LevelProgress, LevelSet } from '../game/progression';
import type { CollectedReward, GameState, LevelDefinition, MoveResult, Tile } from '../game/types';
import type { CameraState } from './camera';
import { transformFor } from './camera';
import { findNearestElementWithinRadius } from './input';

const tileSize = 48;
const gap = 8;
const cellSize = tileSize + gap;
const tileExitDurationMs = 480;
const chainAttackForgivingRadius = 28;
const boardDragReleaseSuppressMs = 160;
const scorePopEdgeInset = 34;

export type HintOverlay = Extract<MoveResult, { kind: 'clear' | 'lucky' | 'shove-clear' }>;

export interface ChainAttackRenderState {
  active: boolean;
  chains: HintOverlay[];
  endsAt?: number | null;
}

export interface RenderUiState {
  hintOverlay: HintOverlay | null;
  chainAttack: ChainAttackRenderState;
  endState?: 'clear' | 'lose' | null;
  endStateStartedAt?: number | null;
  hideComputedEndState?: boolean;
  eventStartedAt?: number | null;
  currentLevelIndex?: number;
  levels?: Pick<LevelDefinition, 'id' | 'title'>[];
  levelSets?: LevelSet[];
  progress?: LevelProgress;
  nextLevelIndex?: number;
  selectedLevelSetIndex?: number;
  levelSelectOpen?: boolean;
  settingsOpen?: boolean;
  scoreGuideOpen?: boolean;
  theme?: 'dark' | 'light';
  audioSettings?: AudioSettings;
  viewportSize?: { width: number; height: number } | null;
  resumeAudioOpen?: boolean;
}

export interface MenuRenderState {
  started: boolean;
  currentLevelIndex: number;
  levels: Pick<LevelDefinition, 'id' | 'title'>[];
  levelSets: LevelSet[];
  progress: LevelProgress;
  nextLevelIndex: number;
  selectedLevelSetIndex: number;
  levelSelectOpen: boolean;
  settingsOpen: boolean;
  scoreGuideOpen: boolean;
  theme: 'dark' | 'light';
  audioSettings: AudioSettings;
  resumeAudioOpen?: boolean;
}

export interface AudioSettings {
  sfx: number;
  music: number;
}

export interface RenderCallbacks {
  onTilePress(tileId: string, traceId?: number): void;
  onBoardMiss?(point: { x: number; y: number }): void;
  onHintPress(): void;
  onChainAttackPress(): void;
  onResetPress?(): void;
  onLevelSelectPress?(): void;
  onLevelSelect?(index: number): void;
  onSettingsPress?(): void;
  onThemeToggle?(): void;
  onAudioSettingChange?(kind: keyof AudioSettings, value: number): void;
  onScoreGuidePress?(): void;
  onLevelSetPrevious?(): void;
  onLevelSetNext?(): void;
  onTitleMenuPress?(): void;
  onNextLevelPress?(): void;
  onOverlayClose?(): void;
  onResumeAudioPress?(): void;
}

export interface MenuRenderCallbacks {
  onPrimePress(): void;
  onPlayPress(): void;
  onLevelSelectPress(): void;
  onLevelSelect(index: number): void;
  onSettingsPress(): void;
  onThemeToggle(): void;
  onAudioSettingChange(kind: keyof AudioSettings, value: number): void;
  onScoreGuidePress(): void;
  onLevelSetPrevious(): void;
  onLevelSetNext(): void;
  onOverlayClose(): void;
  onResumeAudioPress(): void;
}

const emptyUiState: RenderUiState = {
  hintOverlay: null,
  chainAttack: { active: false, chains: [], endsAt: null },
  endState: null,
  endStateStartedAt: null,
  hideComputedEndState: false,
  eventStartedAt: null,
  currentLevelIndex: 0,
  levels: [],
  levelSets: [],
  progress: { completedLevelIds: [], bestScores: {} },
  nextLevelIndex: 0,
  selectedLevelSetIndex: 0,
  levelSelectOpen: false,
  settingsOpen: false,
  scoreGuideOpen: false,
  theme: 'dark',
  audioSettings: { sfx: 0.5, music: 0.5 },
  resumeAudioOpen: false,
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
  const levelSets = uiState.levelSets?.length ? uiState.levelSets : fallbackLevelSets(levels);
  const progress = normalizeProgress(uiState.progress ?? emptyUiState.progress!);
  const nextLevelIndex = uiState.nextLevelIndex ?? 0;
  const selectedLevelSetIndex = uiState.selectedLevelSetIndex ?? 0;
  const hasNextLevel = levelSets.some((set) => set.levels.some((level) => level.index > currentLevelIndex));
  const theme = uiState.theme ?? 'dark';
  const audioSettings = uiState.audioSettings ?? emptyUiState.audioSettings!;
  const renderedEndState = uiState.endState ?? (uiState.hideComputedEndState ? null : endStateFor(state));
  const tilesDisabled = renderedEndState === 'lose' || (state.hearts !== 'infinite' && state.hearts <= 0);
  const impactAnimationDelay = uiState.eventStartedAt ? -Math.max(0, Date.now() - uiState.eventStartedAt) : 0;
  const scoreClass = ['hud__score', hasScoreFeedback(state.lastEvent) ? 'hud__score--pulse' : ''].filter(Boolean).join(' ');
  const scoreButton = renderedEndState
    ? ''
    : `
        <button class="${scoreClass}" type="button" data-action="score-guide" aria-label="Open score guide">
          <span class="hud__score-value">${state.score}</span>
          <span class="hud__score-label">SCORE</span>
        </button>
      `;
  const boardWidth = state.level.columns * cellSize - gap;
  const boardHeight = state.level.rows * cellSize - gap;

  root.innerHTML = `
    <section class="${shellClass}" data-theme="${theme}"${renderedEndState ? ` data-end-state="${renderedEndState}"` : ''}>
      <div class="hud" aria-label="Game status">
        <div class="hud__left">
          <div class="hud__streak">
            <span class="hud__streak-count" aria-label="Streak multiplier ${renderStreakMultiplier(state)}x">${renderStreakMultiplier(state)}x</span>
            <div class="hud__meter" aria-label="Streak meter">
              <span style="height:${renderMeterWidth(state)}%"></span>
            </div>
          </div>
        </div>
        <div class="hud__hearts" aria-label="Hearts">${renderHearts(state)}</div>
        <div class="hud__top-right">
          <button class="hud__level" type="button" data-action="level-select" aria-label="Select level">LEVEL ${currentLevelIndex + 1}</button>
          <button class="hud__settings" type="button" data-action="settings" aria-label="Settings">⚙</button>
        </div>
        <div class="hud__skills">${renderPowerButtons(state)}</div>
        ${scoreButton}
      </div>
      ${renderLevelSelect(levelSets, currentLevelIndex, selectedLevelSetIndex, progress, nextLevelIndex, uiState.levelSelectOpen)}
      ${renderSettings(uiState.settingsOpen, theme, audioSettings, { includeTitleMenu: true })}
      ${renderScoreGuide(uiState.scoreGuideOpen)}
      ${renderResumeOverlay(uiState.resumeAudioOpen)}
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
        ${renderScorePop(state.lastEvent, state, camera, uiState.eventStartedAt ?? null, uiState.viewportSize ?? null)}
        ${renderHeartRestoreOverlay(state.lastEvent, uiState.eventStartedAt ?? null)}
        ${renderChainAttackOverlay(uiState.chainAttack)}
        ${renderEndBanner(
          renderedEndState,
          uiState.endStateStartedAt ?? null,
          hasNextLevel,
          state.score,
          Math.max(progress.bestScores[state.level.id] ?? 0, state.score),
        )}
      </section>
    </section>
  `;

  const tileIdsByButton = new WeakMap<HTMLButtonElement, string>();
  const tileButtonsById = new Map<string, HTMLButtonElement>();
  const pointerHandledButtons = new WeakSet<HTMLButtonElement>();
  let boardDragGestureActive = false;
  let boardDragReleaseSuppressUntil = 0;

  root.querySelectorAll<HTMLButtonElement>('[data-tile-index]').forEach((tile) => {
    const tileIndex = Number(tile.dataset.tileIndex);
    const tileId = state.tiles[tileIndex]?.id;
    if (tileId) {
      tileIdsByButton.set(tile, tileId);
      tileButtonsById.set(tileId, tile);
    }
    if (tile.disabled) return;
    tile.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const traceId = nextInputTraceId;
      nextInputTraceId += 1;
      if (tileId) {
        activeTilePointerStarts.set(event.pointerId, { tileId, traceId, x: event.clientX, y: event.clientY });
      }
    });
    tile.addEventListener('pointerup', (event) => {
      const start = activeTilePointerStarts.get(event.pointerId);
      activeTilePointerStarts.delete(event.pointerId);
      if (!start) return;
      if (shouldSuppressTileReleaseForBoardDrag(boardDragGestureActive, boardDragReleaseSuppressUntil)) {
        pointerHandledButtons.add(tile);
        return;
      }
      if (!isTileReleaseTap(start, { x: event.clientX, y: event.clientY })) return;

      pointerHandledButtons.add(tile);
      pressTileId(start.tileId, callbacks, start.traceId);
    });
    tile.addEventListener('pointercancel', (event) => {
      activeTilePointerStarts.delete(event.pointerId);
    });
    tile.addEventListener('click', () => {
      if (pointerHandledButtons.has(tile)) {
        pointerHandledButtons.delete(tile);
        return;
      }

      const traceId = nextInputTraceId;
      nextInputTraceId += 1;
      pressTileButton(tile, tileIdsByButton, callbacks, traceId);
    });
  });
  const boardStage = root.querySelector<HTMLElement>('.board-stage');
  boardStage?.addEventListener('board-drag-gesture', (event) => {
    const detail = (event as CustomEvent<{ active?: boolean }>).detail;
    boardDragGestureActive = Boolean(detail?.active);
    boardDragReleaseSuppressUntil = Date.now() + boardDragReleaseSuppressMs;
  });
  boardStage?.addEventListener('pointerup', (event) => {
    const start = activeTilePointerStarts.get(event.pointerId);
    if (!start) return;

    activeTilePointerStarts.delete(event.pointerId);
    if (shouldSuppressTileReleaseForBoardDrag(boardDragGestureActive, boardDragReleaseSuppressUntil)) {
      boardDragReleaseSuppressUntil = Date.now() + boardDragReleaseSuppressMs;
      const tile = tileButtonsById.get(start.tileId);
      if (tile) pointerHandledButtons.add(tile);
      return;
    }
    if (!isTileReleaseTap(start, { x: event.clientX, y: event.clientY })) return;

    pressTileId(start.tileId, callbacks, start.traceId);
  });
  boardStage?.addEventListener('pointercancel', (event) => {
    activeTilePointerStarts.delete(event.pointerId);
  });
  boardStage?.addEventListener('click', (event) => {
    if (shouldSuppressTileReleaseForBoardDrag(boardDragGestureActive, boardDragReleaseSuppressUntil)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }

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
  root.querySelectorAll<HTMLButtonElement>('[data-action="score-guide"]').forEach((button) => {
    button.addEventListener('click', () => {
      callbacks.onScoreGuidePress?.();
    });
  });
  root.querySelector<HTMLButtonElement>('[data-action="theme-toggle"]')?.addEventListener('click', () => {
    callbacks.onThemeToggle?.();
  });
  root.querySelector<HTMLButtonElement>('[data-action="title-menu"]')?.addEventListener('click', () => {
    callbacks.onTitleMenuPress?.();
  });
  root.querySelector<HTMLButtonElement>('[data-action="overlay-close"]')?.addEventListener('click', () => {
    callbacks.onOverlayClose?.();
  });
  root.querySelector<HTMLButtonElement>('[data-action="resume-audio"]')?.addEventListener('click', () => {
    callbacks.onResumeAudioPress?.();
  });
  root.querySelector<HTMLButtonElement>('[data-action="level-set-prev"]')?.addEventListener('click', () => {
    callbacks.onLevelSetPrevious?.();
  });
  root.querySelector<HTMLButtonElement>('[data-action="level-set-next"]')?.addEventListener('click', () => {
    callbacks.onLevelSetNext?.();
  });
  bindAudioSettingButtons(root, callbacks.onAudioSettingChange);
  root.querySelector<HTMLButtonElement>('[data-end-action="retry"]')?.addEventListener('click', () => {
    callbacks.onResetPress?.();
  });
  root.querySelector<HTMLButtonElement>('[data-end-action="next"]')?.addEventListener('click', () => {
    callbacks.onNextLevelPress?.();
  });
  root.querySelector<HTMLButtonElement>('[data-end-action="level-select"]')?.addEventListener('click', () => {
    callbacks.onLevelSelectPress?.();
  });
  root.querySelector<HTMLButtonElement>('[data-end-action="title-menu"]')?.addEventListener('click', () => {
    callbacks.onTitleMenuPress?.();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-level-index]').forEach((button) => {
    button.addEventListener('click', () => {
      callbacks.onLevelSelect?.(Number(button.dataset.levelIndex));
    });
  });
}

export function renderMenu(root: HTMLElement, state: MenuRenderState, callbacks: MenuRenderCallbacks): void {
  const actionMarkup = state.started
    ? `
      <div class="menu-actions" aria-label="Main menu">
        <button class="menu-button menu-button--play" type="button" data-action="menu-play">PLAY</button>
        <button class="menu-button" type="button" data-action="level-select">LEVEL SELECT</button>
        <button class="menu-button" type="button" data-action="settings">SETTINGS</button>
      </div>
    `
    : `
      <div class="menu-actions" aria-label="Title menu">
        <button class="menu-button menu-button--start" type="button" data-action="menu-prime">PRESS START</button>
      </div>
    `;

  root.innerHTML = `
    <section class="menu-shell" data-theme="${state.theme}">
      <div class="menu-stage">
        <div class="menu-logo" aria-label="Pixels Go!">
          <img src="./menu-art/title-screen-logo.png" alt="" draggable="false" />
        </div>
        ${actionMarkup}
      </div>
      ${renderLevelSelect(
        state.levelSets,
        state.currentLevelIndex,
        state.selectedLevelSetIndex,
        state.progress,
        state.nextLevelIndex,
        state.levelSelectOpen,
      )}
      ${renderSettings(state.settingsOpen, state.theme, state.audioSettings, {
        includeReset: false,
        includeTitleMenu: false,
      })}
      ${renderScoreGuide(state.scoreGuideOpen)}
      ${renderResumeOverlay(state.resumeAudioOpen)}
    </section>
  `;

  root.querySelector<HTMLButtonElement>('[data-action="menu-prime"]')?.addEventListener('click', callbacks.onPrimePress);
  root.querySelector<HTMLButtonElement>('[data-action="menu-play"]')?.addEventListener('click', callbacks.onPlayPress);
  root.querySelectorAll<HTMLButtonElement>('[data-action="level-select"]').forEach((button) => {
    button.addEventListener('click', callbacks.onLevelSelectPress);
  });
  root.querySelector<HTMLButtonElement>('[data-action="settings"]')?.addEventListener('click', callbacks.onSettingsPress);
  root.querySelectorAll<HTMLButtonElement>('[data-action="score-guide"]').forEach((button) => {
    button.addEventListener('click', callbacks.onScoreGuidePress);
  });
  root.querySelector<HTMLButtonElement>('[data-action="theme-toggle"]')?.addEventListener('click', callbacks.onThemeToggle);
  root.querySelector<HTMLButtonElement>('[data-action="overlay-close"]')?.addEventListener('click', callbacks.onOverlayClose);
  root.querySelector<HTMLButtonElement>('[data-action="resume-audio"]')?.addEventListener('click', callbacks.onResumeAudioPress);
  root.querySelector<HTMLButtonElement>('[data-action="level-set-prev"]')?.addEventListener('click', callbacks.onLevelSetPrevious);
  root.querySelector<HTMLButtonElement>('[data-action="level-set-next"]')?.addEventListener('click', callbacks.onLevelSetNext);
  bindAudioSettingButtons(root, callbacks.onAudioSettingChange);
  root.querySelectorAll<HTMLButtonElement>('[data-level-index]').forEach((button) => {
    button.addEventListener('click', () => {
      callbacks.onLevelSelect(Number(button.dataset.levelIndex));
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
  if (tile.disabled) return;

  const tileId = tileIdsByButton.get(tile);
  if (tileId) {
    callbacks.onTilePress(tileId, traceId);
    return;
  }
}

function pressTileId(tileId: string, callbacks: RenderCallbacks, traceId?: number): void {
  callbacks.onTilePress(tileId, traceId);
}

function shouldSuppressTileReleaseForBoardDrag(boardDragGestureActive: boolean, boardDragReleaseSuppressUntil: number): boolean {
  return boardDragGestureActive || Date.now() <= boardDragReleaseSuppressUntil;
}

function isTileReleaseTap(start: { x: number; y: number }, end: { x: number; y: number }): boolean {
  return Math.hypot(end.x - start.x, end.y - start.y) <= 56;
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

function renderMeterWidth(state: GameState): number {
  if (state.streak.threshold <= 0) return 0;
  return Math.round((state.streak.meter / state.streak.threshold) * 100);
}

function renderStreakMultiplier(state: GameState): number {
  if (state.streak.threshold <= 0 || state.streak.count < state.streak.threshold) return 1;

  const tier = Math.floor(state.streak.count / state.streak.threshold);
  if (tier >= 4) return 8;
  if (tier >= 3) return 6;
  if (tier >= 2) return 4;
  return 2;
}

function renderHearts(state: GameState): string {
  if (state.hearts === 'infinite') return `${renderHudHeart()}<span class="heart hud-heart hud-heart--infinite">∞</span>`;

  const hearts = state.hearts;
  const restoredIndex = restoredHeartIndex(state);
  return Array.from({ length: state.maxHearts }, (_, index) => {
    if (index >= hearts) return renderHudHeart('empty', 'heart--empty');
    if (index === restoredIndex) return renderHudHeart('repair', 'heart--restored');
    return renderHudHeart();
  }).join('');
}

type PixelHeartVariant = 'full' | 'empty' | 'repair';

function renderHudHeart(variant: PixelHeartVariant = 'full', extraClass = ''): string {
  const variantClass = variant === 'repair' ? 'hud-heart--restored' : `hud-heart--${variant}`;
  const classes = ['heart', 'hud-heart', variantClass, extraClass].filter(Boolean).join(' ');

  return `
    <span class="${classes}" aria-hidden="true">
      ${renderPixelHeartSvg(variant)}
    </span>
  `;
}

function renderPixelHeartSvg(variant: PixelHeartVariant): string {
  return `
    <svg viewBox="0 0 64 64" focusable="false">
      ${renderPixelHeartBody(variant)}
    </svg>
  `;
}

function renderPixelHeartHalf(side: 'left' | 'right', variant: PixelHeartVariant): string {
  const transform = side === 'right' ? '<g transform="translate(64 0) scale(-1 1)">' : '<g>';

  return `
    <svg viewBox="0 0 64 64" focusable="false">
      ${transform}
        ${renderPixelHeartHalfBody(variant)}
      </g>
    </svg>
  `;
}

function renderPixelHeartHalfBody(variant: PixelHeartVariant): string {
  if (variant === 'repair') {
    return `
      ${renderPixelHeartHalfShell()}
      <path class="hud-heart__green" d="M17 19 H24 V24 H29 V28 H25 V32 H29 V35 H25 V40 H20 V34 H14 V28 H14 V24 H17 Z"></path>
      <path class="hud-heart__green-shine" d="M19 20 H25 V23 H19 Z"></path>
    `;
  }

  if (variant === 'empty') {
    return `
      ${renderPixelHeartHalfShell()}
      <path class="hud-heart__empty" d="M17 19 H24 V24 H29 V28 H25 V32 H29 V35 H25 V40 H20 V34 H14 V28 H14 V24 H17 Z"></path>
      <path class="hud-heart__empty-shine" d="M19 20 H25 V23 H19 Z"></path>
    `;
  }

  return `
    ${renderPixelHeartHalfShell()}
    <path class="hud-heart__red" d="M17 19 H24 V24 H29 V28 H25 V32 H29 V35 H25 V40 H20 V34 H14 V28 H14 V24 H17 Z"></path>
    <path class="hud-heart__shine" d="M19 20 H25 V23 H19 Z"></path>
  `;
}

function renderPixelHeartHalfShell(): string {
  return `
    <path class="hud-heart__black" d="M12 8 H24 V14 H30 V20 H34 V27 H30 V32 H34 V39 H30 V56 H28 V50 H22 V44 H16 V38 H10 V32 H4 V14 H12 Z"></path>
    <path class="hud-heart__blue-deep" d="M13 12 H24 V18 H30 V24 H33 V28 H29 V32 H33 V38 H29 V50 H23 V44 H17 V38 H11 V32 H7 V18 H13 Z"></path>
    <path class="hud-heart__blue" d="M15 14 H24 V20 H30 V26 H32 V28 H28 V32 H32 V37 H28 V48 H24 V42 H18 V36 H12 V30 H10 V20 H15 Z"></path>
    <path class="hud-heart__white" d="M16 16 H24 V22 H30 V27 H30 V28 H26 V32 H30 V36 H26 V45 H24 V42 H18 V36 H12 V30 H12 V22 H16 Z"></path>
  `;
}

function renderPixelHeartBody(variant: PixelHeartVariant): string {
  if (variant === 'empty') {
    return `
      ${renderPixelHeartShell()}
      <path class="hud-heart__empty" d="M17 19 H24 V24 H29 V30 H30 V44 H26 V40 H20 V34 H14 V28 H14 V24 H17 Z"></path>
      <path class="hud-heart__empty" d="M47 19 H40 V24 H35 V30 H34 V44 H38 V40 H44 V34 H50 V28 H50 V24 H47 Z"></path>
      <path class="hud-heart__empty" d="M29 30 H35 V44 H29 Z"></path>
      <path class="hud-heart__empty-shine" d="M19 20 H25 V23 H19 Z M45 20 H39 V23 H45 Z"></path>
    `;
  }

  if (variant === 'repair') {
    return `
      ${renderPixelHeartShell()}
      <path class="hud-heart__green" d="M17 19 H24 V24 H29 V30 H30 V44 H26 V40 H20 V34 H14 V28 H14 V24 H17 Z"></path>
      <path class="hud-heart__green" d="M47 19 H40 V24 H35 V30 H34 V44 H38 V40 H44 V34 H50 V28 H50 V24 H47 Z"></path>
      <path class="hud-heart__green" d="M29 30 H35 V44 H29 Z"></path>
      <path class="hud-heart__green-shine" d="M19 20 H25 V23 H19 Z M45 20 H39 V23 H45 Z"></path>
    `;
  }

  return `
    ${renderPixelHeartShell()}
    <path class="hud-heart__red" d="M17 19 H24 V24 H29 V30 H30 V44 H26 V40 H20 V34 H14 V28 H14 V24 H17 Z"></path>
    <path class="hud-heart__red" d="M47 19 H40 V24 H35 V30 H34 V44 H38 V40 H44 V34 H50 V28 H50 V24 H47 Z"></path>
    <path class="hud-heart__red" d="M29 30 H35 V44 H29 Z"></path>
    <path class="hud-heart__shine" d="M19 20 H25 V23 H19 Z M45 20 H39 V23 H45 Z"></path>
  `;
}

function renderPixelHeartShell(): string {
  return `
    <path class="hud-heart__black" d="M12 8 H24 V14 H30 V20 H34 V56 H28 V50 H22 V44 H16 V38 H10 V32 H4 V14 H12 Z M52 8 H40 V14 H34 V20 H30 V56 H36 V50 H42 V44 H48 V38 H54 V32 H60 V14 H52 Z"></path>
    <path class="hud-heart__blue-deep" d="M13 12 H24 V18 H30 V24 H33 V53 H29 V49 H23 V43 H17 V37 H11 V31 H7 V18 H13 Z M51 12 H40 V18 H34 V24 H31 V53 H35 V49 H41 V43 H47 V37 H53 V31 H57 V18 H51 Z"></path>
    <path class="hud-heart__blue" d="M15 14 H24 V20 H30 V26 H32 V50 H30 V48 H24 V42 H18 V36 H12 V30 H10 V20 H15 Z M49 14 H40 V20 H34 V26 H32 V50 H34 V48 H40 V42 H46 V36 H52 V30 H54 V20 H49 Z"></path>
    <path class="hud-heart__blue hud-heart__glass-center" d="M30 26 H34 V50 H30 Z"></path>
    <path class="hud-heart__white" d="M16 16 H24 V22 H30 V28 H31 V47 H30 V46 H25 V41 H19 V35 H13 V29 H12 V22 H16 Z M48 16 H40 V22 H34 V28 H33 V47 H34 V46 H39 V41 H45 V35 H51 V29 H52 V22 H48 Z"></path>
    <path class="hud-heart__white" d="M30 28 H34 V47 H30 Z"></path>
  `;
}

function renderPowerButtons(state: GameState): string {
  const hintDisabled = state.inventory.hints <= 0 ? ' disabled aria-disabled="true"' : '';
  const chainDisabled = state.inventory.chainAttacks <= 0 ? ' disabled aria-disabled="true"' : '';

  return `
    <button class="hud__skill hud__hint" type="button" data-action="hint" aria-label="Use hint"${hintDisabled}>
      <span class="hud__skill-icon" aria-hidden="true">
        <span class="hud__bulb">
          <span class="hud__bulb-glass"></span>
          <span class="hud__bulb-shine"></span>
          <span class="hud__bulb-rim"></span>
          <span class="hud__bulb-base"></span>
        </span>
      </span>
      <span class="hud__skill-count">x${state.inventory.hints}</span>
    </button>
    <button class="hud__skill hud__chain" type="button" data-action="chain" aria-label="Use Chain Attack"${chainDisabled}>
      <span class="hud__skill-icon hud__bolt" aria-hidden="true">⚡</span>
      <span class="hud__skill-count">x${state.inventory.chainAttacks}</span>
    </button>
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
    ...collisionRoleClassesFor(tile, state),
    tile.charged ? 'tile--charged' : '',
    chainMarked ? 'tile--chain-marked' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const disabled = tile.status !== 'active' || tilesDisabled ? ' disabled aria-disabled="true"' : '';

  const tileColor = state.level.photoImageUrl ? 'var(--board-empty-bg)' : (tile.paletteColor ?? '#f4dfb8');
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
  const boardWidth = level.columns * cellSize - gap;
  const boardHeight = level.rows * cellSize - gap;
  const imageSize = Math.max(boardWidth, boardHeight);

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

function collisionRoleClassesFor(tile: Tile, state: GameState): string[] {
  const event = state.lastEvent;
  if (!event || (event.kind !== 'bad-collision' && event.kind !== 'shove-heartbreak')) return [];

  return [
    tile.id === event.tileIds[0] ? 'tile--collision-source' : '',
    tile.id === event.hitTileId ? 'tile--collision-blocker' : '',
  ].filter(Boolean);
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

  const remainingSeconds = chainAttack.endsAt ? Math.max(0, Math.ceil((chainAttack.endsAt - Date.now()) / 1000)) : 0;

  return `
    <div class="chain-attack-overlay">
      <strong>CHAIN ATTACK</strong>
      <span>CLICK THOSE CHAINS!</span>
      <em>${remainingSeconds}</em>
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

function renderEndBanner(
  endState: 'clear' | 'lose' | null,
  startedAt: number | null,
  hasNextLevel = false,
  score = 0,
  bestScore = score,
): string {
  if (!endState) return '';

  const label = endState === 'clear' ? 'LEVEL CLEAR' : 'TRY AGAIN';
  const className = endState === 'clear' ? 'end-banner--clear' : 'end-banner--lose';
  const animationDelay = startedAt ? -Math.max(0, Date.now() - startedAt) : 0;
  const nextButton = endState === 'clear' && hasNextLevel ? '<button type="button" data-end-action="next">NEXT</button>' : '';

  return `
    <div class="end-banner ${className}" role="status" style="animation-delay:${animationDelay}ms">
      <strong>${label}</strong>
      ${endState === 'clear' ? `<span class="end-banner__score">SCORE ${score}</span><span class="end-banner__best">BEST ${bestScore}</span>` : ''}
      <div class="end-banner__actions">
        ${nextButton}
        <button type="button" data-end-action="retry">RETRY</button>
        <button type="button" data-end-action="level-select">LEVEL SELECT</button>
        <button type="button" data-end-action="title-menu">TITLE MENU</button>
      </div>
    </div>
  `;
}

function renderLevelSelect(
  levelSets: LevelSet[],
  currentLevelIndex: number,
  selectedLevelSetIndex: number,
  progress: LevelProgress,
  nextLevelIndex: number,
  open = false,
): string {
  if (!open || levelSets.length === 0) return '';

  const setIndex = Math.max(0, Math.min(levelSets.length - 1, selectedLevelSetIndex));
  const set = levelSets[setIndex];
  const unlockAll = set.id === 'levels';
  const buttons = set.levels
    .map((level, indexInSet) => {
      const completed = progress.completedLevelIds.includes(level.id);
      const current = level.index === nextLevelIndex;
      const unlocked = unlockAll || completed || current;
      const classes = [
        'level-gallery__card',
        completed ? 'level-gallery__card--complete' : '',
        current ? 'level-gallery__card--current' : '',
        !unlocked ? 'level-gallery__card--locked' : '',
        level.index === currentLevelIndex ? 'level-gallery__card--selected' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const preview =
        completed && level.photoImageUrl
          ? `<span class="level-gallery__photo" style="background-image:url('${level.photoImageUrl}')"></span>`
          : `<span class="level-gallery__mystery">${completed ? 'CLEAR' : '???'}</span>`;
      const score = progress.bestScores[level.id];
      const scoreLabel = completed && Number.isFinite(score) ? `<span class="level-gallery__score">BEST ${score}</span>` : '';
      const disabled = unlocked ? '' : ' disabled aria-disabled="true"';

      return `
        <button class="${classes}" type="button" data-level-index="${level.index}"${disabled}>
          ${preview}
          <span class="level-gallery__label">LEVEL ${indexInSet + 1}</span>
          ${scoreLabel}
        </button>
      `;
    })
    .join('');

  return `
    <section class="modal-backdrop" aria-label="Level selection">
      <div class="modal-panel level-gallery">
        <button class="modal-panel__close" type="button" data-action="overlay-close" aria-label="Close menu">×</button>
        <div class="level-gallery__header">
          <button
            class="level-gallery__nav level-gallery__nav--prev"
            type="button"
            data-action="level-set-prev"
            aria-label="Previous set"
          >◀</button>
          <strong>${set.title}</strong>
          <button
            class="level-gallery__nav level-gallery__nav--next"
            type="button"
            data-action="level-set-next"
            aria-label="Next set"
          >▶</button>
        </div>
        <div class="level-gallery__grid">
          ${buttons}
        </div>
      </div>
    </section>
  `;
}

function fallbackLevelSets(levels: Pick<LevelDefinition, 'id' | 'title'>[]): LevelSet[] {
  if (levels.length === 0) return [];

  return [
    {
      id: 'levels',
      title: 'Levels',
      levels: levels.map((level, index) => ({
        id: level.id,
        title: level.title,
        index,
        rows: 0,
        columns: 0,
        hearts: 3,
        tiles: [],
      })),
    },
  ];
}

function normalizeProgress(progress: LevelProgress): LevelProgress {
  return { completedLevelIds: progress.completedLevelIds, bestScores: progress.bestScores ?? {} };
}

function hasScoreFeedback(event: MoveResult | null): boolean {
  return Boolean(event && 'score' in event && event.score);
}

function renderSettings(
  open = false,
  theme: 'dark' | 'light' = 'dark',
  audioSettings: AudioSettings = { sfx: 0.5, music: 0.5 },
  options: { includeReset?: boolean; includeTitleMenu?: boolean } = {},
): string {
  if (!open) return '';

  const nextTheme = theme === 'dark' ? 'LIGHT' : 'DARK';
  const resetButton = options.includeReset === false ? '' : '<button type="button" data-action="reset">RESET MAP</button>';
  const titleMenuButton =
    options.includeTitleMenu === false ? '' : '<button type="button" data-action="title-menu">TITLE MENU</button>';
  const actions = [
    resetButton,
    '<button type="button" data-action="score-guide">SCORE GUIDE</button>',
    `<button type="button" data-action="theme-toggle">${nextTheme} MODE</button>`,
    titleMenuButton,
  ]
    .filter(Boolean)
    .join('');

  return `
    <section class="modal-backdrop" aria-label="Settings menu">
      <div class="modal-panel settings-panel">
        <button class="modal-panel__close" type="button" data-action="overlay-close" aria-label="Close menu">×</button>
        <h2>SETTINGS</h2>
        <div class="settings-panel__actions">
          ${actions}
        </div>
        <div class="settings-panel__audio">
          ${renderVolumePicker('sfx', 'SFX', audioSettings.sfx)}
          ${renderVolumePicker('music', 'MUSIC', audioSettings.music)}
        </div>
      </div>
    </section>
  `;
}

function renderResumeOverlay(open = false): string {
  if (!open) return '';

  return `
    <section class="modal-backdrop resume-overlay" aria-label="Game paused">
      <div class="modal-panel resume-panel">
        <h2>PAUSED</h2>
        <p>Tap continue to wake the game audio.</p>
        <button type="button" data-action="resume-audio">CONTINUE</button>
      </div>
    </section>
  `;
}

function bindAudioSettingButtons(
  root: HTMLElement,
  onAudioSettingChange?: (kind: keyof AudioSettings, value: number) => void,
): void {
  root.querySelectorAll<HTMLButtonElement>('[data-audio-kind]').forEach((button) => {
    let handledPointerRelease = false;
    const applyAudioSetting = () => {
      onAudioSettingChange?.(button.dataset.audioKind as keyof AudioSettings, Number(button.dataset.audioValue));
    };

    button.addEventListener('pointerup', (event) => {
      if (event.pointerType === 'mouse') return;

      event.preventDefault();
      handledPointerRelease = true;
      applyAudioSetting();
    });

    button.addEventListener('click', (event) => {
      if (handledPointerRelease) {
        event.preventDefault();
        handledPointerRelease = false;
        return;
      }

      applyAudioSetting();
    });
  });
}

function renderScoreGuide(open = false): string {
  if (!open) return '';

  return `
    <section class="modal-backdrop" aria-label="Score guide">
      <div class="modal-panel score-guide">
        <button class="modal-panel__close" type="button" data-action="overlay-close" aria-label="Close menu">×</button>
        <h2>SCORE GUIDE</h2>
        <dl class="score-guide__list">
          <div><dt>Tile Clear</dt><dd>50 points per tile</dd></div>
          <div>
            <dt>BONUS!!</dt>
            <dd>
              <span class="score-guide__bonus-example" aria-label="Right arrow hits up arrow">
                <span>▶</span><em>+</em><span>▲</span>
              </span>
              Two-tile lucky clear adds +50 before multiplier
            </dd>
          </div>
          <div><dt>SHOVE</dt><dd>3+ shove clears add bonus points</dd></div>
          <div><dt>COMBO</dt><dd>Shove-through blockers add +75 each and keep shove bonuses</dd></div>
          <div><dt>Streak</dt><dd>Meter boosts scores at 2x, 4x, 6x, then 8x</dd></div>
        </dl>
      </div>
    </section>
  `;
}

function renderVolumePicker(kind: keyof AudioSettings, label: string, value: number): string {
  const steps = [0, 0.25, 0.5, 0.75, 1];
  const buttons = steps
    .map((step) => {
      const active = Math.abs(value - step) < 0.01 ? ' volume-picker__button--active' : '';
      return `<button class="volume-picker__button${active}" type="button" data-audio-kind="${kind}" data-audio-value="${step}">${Math.round(step * 100)}%</button>`;
    })
    .join('');

  return `
    <div class="volume-picker">
      <strong>${label}</strong>
      <div class="volume-picker__track" aria-hidden="true">
        <span style="width:${Math.round(value * 100)}%"></span>
      </div>
      <div class="volume-picker__buttons">${buttons}</div>
    </div>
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

function renderScorePop(
  event: MoveResult | null,
  state: GameState,
  camera: CameraState,
  startedAt: number | null,
  viewportSize: { width: number; height: number } | null,
): string {
  if (!event || !('score' in event) || !event.score) return '';

  const anchor = scoreAnchorFor(event.score.exitTileIds, state, camera, viewportSize);
  const animationDelay = startedAt ? -Math.max(0, Date.now() - startedAt) : 0;
  const classes = ['score-pop', event.score.bold ? 'score-pop--bold' : ''].filter(Boolean).join(' ');

  return `<div class="${classes}" style="left:${anchor.x}px;top:${anchor.y}px;animation-delay:${animationDelay}ms">${escapeHtml(event.score.label)}</div>`;
}

function renderHeartBreak(event: MoveResult | null, state: GameState, impactAnimationDelay = 0): string {
  if (!isImpactEvent(event)) return '';

  const anchor = impactAnchorFor(event, state);

  return `
    <div class="heart-break" aria-label="Heart broken" style="left:${anchor.x}px;top:${anchor.y + 58}px;pointer-events:none;animation-delay:${impactAnimationDelay}ms">
      <span class="heart-break__half heart-break__half--left">${renderPixelHeartHalf('left', 'full')}</span>
      <span class="heart-break__half heart-break__half--right">${renderPixelHeartHalf('right', 'full')}</span>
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
        <span class="heart-restore__half heart-restore__half--left">${renderPixelHeartHalf('left', 'full')}</span>
        <span class="heart-restore__half heart-restore__half--right">${renderPixelHeartHalf('right', 'full')}</span>
        <span class="heart-restore__whole">${renderPixelHeartSvg('repair')}</span>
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

function scoreAnchorFor(
  tileIds: string[],
  state: GameState,
  camera: CameraState,
  viewportSize: { width: number; height: number } | null,
): { x: number; y: number } {
  const boardWidth = state.level.columns * cellSize - gap;
  const boardHeight = state.level.rows * cellSize - gap;
  const anchors = tileIds
    .map((tileId) => state.tiles.find((tile) => tile.id === tileId))
    .filter((tile): tile is Tile => Boolean(tile))
    .map((tile) => {
      const centerX = tile.column * cellSize + tileSize / 2;
      const centerY = tile.row * cellSize + tileSize / 2;

      if (tile.direction === 'up') return { x: centerX, y: 0 };
      if (tile.direction === 'right') return { x: boardWidth, y: centerY };
      if (tile.direction === 'down') return { x: centerX, y: boardHeight };
      return { x: 0, y: centerY };
    });

  if (anchors.length === 0) return boardPointToScreenPoint({ x: boardWidth / 2, y: boardHeight / 2 }, boardWidth, boardHeight, camera, viewportSize);

  const boardPoint = {
    x: Math.round(anchors.reduce((sum, anchor) => sum + anchor.x, 0) / anchors.length),
    y: Math.round(anchors.reduce((sum, anchor) => sum + anchor.y, 0) / anchors.length),
  };

  return boardPointToScreenPoint(boardPoint, boardWidth, boardHeight, camera, viewportSize);
}

function boardPointToScreenPoint(
  point: { x: number; y: number },
  boardWidth: number,
  boardHeight: number,
  camera: CameraState,
  viewportSize: { width: number; height: number } | null,
): { x: number; y: number } {
  if (!viewportSize) return point;

  const screenPoint = {
    x: viewportSize.width / 2 + camera.x + camera.scale * (point.x - boardWidth / 2),
    y: viewportSize.height / 2 + camera.y + camera.scale * (point.y - boardHeight / 2),
  };

  return {
    x: clampCoordinate(screenPoint.x, viewportSize.width, scorePopEdgeInset),
    y: clampCoordinate(screenPoint.y, viewportSize.height, scorePopEdgeInset),
  };
}

function clampCoordinate(value: number, size: number, inset: number): number {
  if (size <= inset * 2) return Math.round(size / 2);

  return Math.round(Math.min(Math.max(value, inset), size - inset));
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
