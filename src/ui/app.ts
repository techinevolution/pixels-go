import { createGameState, resolveChainAttackMiss, resolveTileTap } from '../game/engine';
import { createAudioManager, type AudioVolumes, type SoundId } from '../game/audio';
import { getLevelByIndex, levelPack } from '../game/levelPack';
import {
  completeLevel,
  levelSetsFor,
  loadProgress,
  nextUnfinishedLevelIndex,
  saveProgress,
  setIndexForLevel,
  type LevelProgress,
} from '../game/progression';
import { findBestHint, findCurrentChains } from '../game/solver';
import type { GameState, MoveResult, PowerUpKind } from '../game/types';
import { cameraForBoardFit, cameraForPointFocus, createCamera, type CameraState } from './camera';
import { attachBoardInput } from './input';
import { renderCamera, renderGame, renderMenu, type RenderUiState } from './render';

const chainAttackDurationMs = 10_000;
const tileExitDurationMs = 480;
const eventPopDurationMs = 950;
const heartRestoreDurationMs = 1_200;
const collisionFeedbackDurationMs = 2_000;
const shoveContactSoundGapMs = 70;
const cellSize = 56;
const gap = 8;
const shoveCameraHoldMs = 280;
const luckyCameraHoldMs = 520;

export interface StartAppOptions {
  showMenu?: boolean;
}

export function startApp(root: HTMLElement, options: StartAppOptions = {}): void {
  let currentLevelIndex = 0;
  let state = createLevelState(currentLevelIndex);
  const uiState = createAppUiState();
  let progress = loadProgress(levelPack);
  let audioSettings = loadAudioSettings();
  uiState.theme = loadThemeSetting();
  let selectedLevelSetIndex = setIndexForLevel(levelPack, nextUnfinishedLevelIndex(levelPack, progress));
  const camera = createCamera();
  const audio = createAudioManager({ basePath: './audio/', volumes: audioSettings });
  let screen: 'menu' | 'game' = options.showMenu ? 'menu' : 'game';
  let menuStarted = false;
  let chainAttackTimer: ReturnType<typeof setTimeout> | null = null;
  let tileCleanupTimer: ReturnType<typeof setTimeout> | null = null;
  let eventCleanupTimer: ReturnType<typeof setTimeout> | null = null;
  let cameraRestoreTimer: ReturnType<typeof setTimeout> | null = null;
  let cameraBeforePulse: CameraState | null = null;
  let chainAttackCameraBefore: CameraState | null = null;
  let playedEndState: RenderUiState['endState'] = null;
  let lastStageSize: { width: number; height: number } | null = null;
  let fitCameraOnNextGameDraw = screen === 'game';

  const clearChainAttackTimer = () => {
    if (!chainAttackTimer) return;

    clearTimeout(chainAttackTimer);
    chainAttackTimer = null;
  };

  const scheduleChainAttackExpiration = () => {
    clearChainAttackTimer();
    const endsAt = uiState.chainAttack.endsAt;
    if (!uiState.chainAttack.active || !endsAt) return;

    chainAttackTimer = setTimeout(() => {
      chainAttackTimer = null;
      const wasActive = uiState.chainAttack.active;
      expireChainAttack(uiState);
      if (wasActive && !uiState.chainAttack.active) restoreChainAttackCamera();
      draw();
    }, Math.max(0, endsAt - Date.now()));
  };

  const scheduleTileCleanup = () => {
    if (tileCleanupTimer) return;
    if (!state.tiles.some((tile) => tile.status === 'exiting')) return;
    const delay = nextTileCleanupDelay(state);

    tileCleanupTimer = setTimeout(() => {
      tileCleanupTimer = null;
      cleanupFinishedAnimations(state);
      if (state.tiles.some((tile) => tile.status === 'exiting')) scheduleTileCleanup();
      draw();
    }, delay);
  };

  const scheduleEventCleanup = (result?: MoveResult) => {
    if (eventCleanupTimer) clearTimeout(eventCleanupTimer);

    if (!hasVisibleTimedFeedback(result)) {
      eventCleanupTimer = null;
      uiState.eventStartedAt = null;
      return;
    }

    eventCleanupTimer = setTimeout(() => {
      eventCleanupTimer = null;
      state.lastEvent = null;
      uiState.eventStartedAt = null;
      draw();
    }, eventDurationFor(result));
  };

  const scheduleAnimationCleanup = (result?: MoveResult) => {
    scheduleTileCleanup();
    scheduleEventCleanup(result);
  };

  const resetCamera = () => {
    Object.assign(camera, createCamera());
    fitCameraOnNextGameDraw = screen === 'game';
  };

  const readStageSize = (stage: HTMLElement): { width: number; height: number } | null => {
    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width > 0 && stageRect.height > 0) {
      lastStageSize = { width: stageRect.width, height: stageRect.height };
      return lastStageSize;
    }

    return lastStageSize;
  };

  const fitCameraToCurrentTileMap = (stage: HTMLElement): boolean => {
    const stageSize = readStageSize(stage);
    if (!stageSize) return false;

    fitCameraToDisplayedTileMap(state, camera, stageSize);
    return true;
  };

  const resetTransientUi = () => {
    uiState.hintOverlay = null;
    uiState.chainAttack = { active: false, chains: [], endsAt: null };
    uiState.endState = null;
    uiState.endStateStartedAt = null;
    uiState.hideComputedEndState = false;
    uiState.eventStartedAt = null;
    state.lastEvent = null;
    playedEndState = null;
    clearChainAttackTimer();
    if (tileCleanupTimer) {
      clearTimeout(tileCleanupTimer);
      tileCleanupTimer = null;
    }
    if (eventCleanupTimer) {
      clearTimeout(eventCleanupTimer);
      eventCleanupTimer = null;
    }
    if (cameraRestoreTimer) {
      clearTimeout(cameraRestoreTimer);
      cameraRestoreTimer = null;
    }
    cameraBeforePulse = null;
    chainAttackCameraBefore = null;
  };

  const resetLevel = () => {
    state = createLevelState(currentLevelIndex);
    uiState.levelSelectOpen = false;
    uiState.settingsOpen = false;
    uiState.scoreGuideOpen = false;
    resetTransientUi();
    resetCamera();
    startLevelMusic();
  };

  const selectLevel = (levelIndex: number) => {
    currentLevelIndex = Math.max(0, Math.min(levelPack.length - 1, levelIndex));
    selectedLevelSetIndex = setIndexForLevel(levelPack, currentLevelIndex);
    uiState.currentLevelIndex = currentLevelIndex;
    uiState.settingsOpen = false;
    uiState.scoreGuideOpen = false;
    screen = 'game';
    resetLevel();
  };

  const startLevelMusic = () => {
    void audio.startLoop('gameMusic');
  };

  const startMenuMusic = () => {
    void audio.startLoop('menuMusic');
  };

  const playFromMenu = () => {
    currentLevelIndex = nextUnfinishedLevelIndex(levelPack, progress);
    selectedLevelSetIndex = setIndexForLevel(levelPack, currentLevelIndex);
    uiState.currentLevelIndex = currentLevelIndex;
    state = createLevelState(currentLevelIndex);
    screen = 'game';
    uiState.levelSelectOpen = false;
    uiState.settingsOpen = false;
    uiState.scoreGuideOpen = false;
    resetTransientUi();
    resetCamera();
    startLevelMusic();
  };

  const startChainAttackCamera = () => {
    const stage = root.querySelector<HTMLElement>('.board-stage');
    if (!stage) return;

    const stageSize = readStageSize(stage);
    if (!stageSize) {
      resetCamera();
      return;
    }

    const boardWidth = state.level.columns * cellSize - gap;
    const boardHeight = state.level.rows * cellSize - gap;
    const fitCamera = cameraForBoardFit(boardWidth, boardHeight, stageSize.width, stageSize.height);
    if (!Number.isFinite(fitCamera.scale) || fitCamera.scale >= camera.scale * 0.96) return;

    if (cameraRestoreTimer) {
      clearTimeout(cameraRestoreTimer);
      cameraRestoreTimer = null;
      cameraBeforePulse = null;
    }

    chainAttackCameraBefore = chainAttackCameraBefore ?? { ...camera };
    Object.assign(camera, fitCamera);
  };

  const restoreChainAttackCamera = () => {
    if (!chainAttackCameraBefore) return;

    Object.assign(camera, chainAttackCameraBefore);
    chainAttackCameraBefore = null;
    renderCamera(root, camera);
  };

  const startSuperHintChainAttack = () => {
    state.lastEvent = null;
    uiState.eventStartedAt = null;
    uiState.hintOverlay = null;
    uiState.chainAttack = {
      active: true,
      chains: findCurrentChains(state),
      endsAt: Date.now() + chainAttackDurationMs,
    };
    refreshChainAttack(state, uiState);
    if (uiState.chainAttack.active) startChainAttackCamera();
    scheduleChainAttackExpiration();
    void audio.play('chainAttack');
    scheduleAnimationCleanup();
  };

  const startCameraMoment = (nextCamera: CameraState, holdMs: number) => {
    const stage = root.querySelector<HTMLElement>('.board-stage');
    if (!stage) return;

    const previousCamera = cameraBeforePulse ?? { ...camera };
    cameraBeforePulse = previousCamera;
    if (cameraRestoreTimer) clearTimeout(cameraRestoreTimer);

    Object.assign(camera, nextCamera);

    cameraRestoreTimer = setTimeout(() => {
      cameraRestoreTimer = null;
      Object.assign(camera, previousCamera);
      cameraBeforePulse = null;
      renderCamera(root, camera);
    }, holdMs);
  };

  const focusCameraForLevelClear = () => {
    const stage = root.querySelector<HTMLElement>('.board-stage');
    if (cameraRestoreTimer) {
      clearTimeout(cameraRestoreTimer);
      cameraRestoreTimer = null;
      cameraBeforePulse = null;
    }
    chainAttackCameraBefore = null;

    if (!stage) {
      resetCamera();
      return;
    }

    const stageSize = readStageSize(stage);
    if (!stageSize) {
      resetCamera();
      return;
    }

    const boardWidth = state.level.columns * cellSize - gap;
    const boardHeight = state.level.rows * cellSize - gap;
    Object.assign(camera, cameraForBoardFit(boardWidth, boardHeight, stageSize.width, stageSize.height));
  };

  const maybeStartCameraMoment = (result: MoveResult) => {
    const stage = root.querySelector<HTMLElement>('.board-stage');
    if (!stage) return;

    const stageSize = readStageSize(stage);
    if (!stageSize) return;

    const boardWidth = state.level.columns * cellSize - gap;
    const boardHeight = state.level.rows * cellSize - gap;

    if (result.kind === 'shove-clear') {
      if (displayedTilesFitCurrentCamera(state, camera, boardWidth, boardHeight, stageSize.width, stageSize.height)) return;

      const fitCamera = cameraForDisplayedTilesFit(state, boardWidth, boardHeight, stageSize.width, stageSize.height);
      if (!Number.isFinite(fitCamera.scale) || fitCamera.scale >= camera.scale * 0.96) return;

      startCameraMoment(fitCamera, shoveCameraHoldMs);
      return;
    }

    if (result.kind === 'lucky') {
      if (displayedTilesFitCurrentCamera(state, camera, boardWidth, boardHeight, stageSize.width, stageSize.height)) return;

      const fitCamera = cameraForBoardFit(boardWidth, boardHeight, stageSize.width, stageSize.height);
      if (!Number.isFinite(fitCamera.scale) || fitCamera.scale >= camera.scale * 0.96) return;

      startCameraMoment(fitCamera, luckyCameraHoldMs);
      return;
    }

    if (result.kind !== 'bad-collision' && result.kind !== 'shove-heartbreak' && result.kind !== 'chain-miss') return;

    const point = eventAnchorFor(state, result);
    if (!point) return;

    startCameraMoment(cameraForPointFocus(point, boardWidth, boardHeight), collisionFeedbackDurationMs);
  };

  const syncEndState = () => {
    const nextEndState = endStateFor(state);
    uiState.endState = nextEndState;
    if (!nextEndState) {
      if (state.tiles.some((tile) => tile.status === 'active')) playedEndState = null;
      uiState.endStateStartedAt = null;
      uiState.hideComputedEndState = false;
      return;
    }

    if (nextEndState === 'lose' && isImpactEvent(state.lastEvent)) {
      uiState.endState = null;
      uiState.hideComputedEndState = true;
      return;
    }

    uiState.hideComputedEndState = false;
    uiState.endStateStartedAt = uiState.endStateStartedAt ?? Date.now();
    if (playedEndState === nextEndState) return;

    playedEndState = nextEndState;
    if (nextEndState === 'clear') {
      progress = completeLevel(progress, state.level.id, state.score);
      selectedLevelSetIndex = setIndexForLevel(levelPack, nextUnfinishedLevelIndex(levelPack, progress));
      saveProgress(progress);
      focusCameraForLevelClear();
    }
    if (nextEndState === 'clear') {
      audio.fadeOutLoop(650);
      void audio.play('levelWin');
    } else {
      void audio.play('levelLose');
    }
  };

  const draw = () => {
    if (screen === 'menu') {
      renderMenu(
        root,
        {
          started: menuStarted,
          currentLevelIndex,
          levels: levelPack.map((level) => ({ id: level.id, title: level.title })),
          levelSets: levelSetsFor(levelPack),
          progress,
          nextLevelIndex: nextUnfinishedLevelIndex(levelPack, progress),
          selectedLevelSetIndex,
          levelSelectOpen: Boolean(uiState.levelSelectOpen),
          settingsOpen: Boolean(uiState.settingsOpen),
          scoreGuideOpen: Boolean(uiState.scoreGuideOpen),
          theme: uiState.theme ?? 'dark',
          audioSettings,
        },
        {
          onPrimePress() {
            playUiTap();
            menuStarted = true;
            uiState.levelSelectOpen = false;
            uiState.settingsOpen = false;
            uiState.scoreGuideOpen = false;
            startMenuMusic();
            draw();
          },
          onPlayPress() {
            playUiTap();
            playFromMenu();
            draw();
          },
          onLevelSelectPress() {
            playUiTap();
            uiState.levelSelectOpen = !uiState.levelSelectOpen;
            uiState.settingsOpen = false;
            uiState.scoreGuideOpen = false;
            selectedLevelSetIndex = setIndexForLevel(levelPack, nextUnfinishedLevelIndex(levelPack, progress));
            draw();
          },
          onLevelSelect(levelIndex) {
            playUiTap();
            selectLevel(levelIndex);
            draw();
          },
          onSettingsPress() {
            playUiTap();
            uiState.settingsOpen = !uiState.settingsOpen;
            uiState.levelSelectOpen = false;
            uiState.scoreGuideOpen = false;
            draw();
          },
          onScoreGuidePress() {
            playUiTap();
            uiState.scoreGuideOpen = true;
            uiState.settingsOpen = false;
            uiState.levelSelectOpen = false;
            draw();
          },
          onThemeToggle() {
            playUiTap();
            uiState.theme = uiState.theme === 'dark' ? 'light' : 'dark';
            saveAudioSettings(audioSettings, uiState.theme);
            draw();
          },
          onAudioSettingChange(kind, value) {
            playUiTap();
            audioSettings = { ...audioSettings, [kind]: value };
            audio.setVolumes(audioSettings);
            saveAudioSettings(audioSettings, uiState.theme ?? 'dark');
            draw();
          },
          onLevelSetPrevious() {
            playUiTap();
            selectedLevelSetIndex = Math.max(0, selectedLevelSetIndex - 1);
            draw();
          },
          onLevelSetNext() {
            playUiTap();
            selectedLevelSetIndex = Math.min(levelSetsFor(levelPack).length - 1, selectedLevelSetIndex + 1);
            draw();
          },
          onOverlayClose() {
            playUiTap();
            uiState.levelSelectOpen = false;
            uiState.settingsOpen = false;
            uiState.scoreGuideOpen = false;
            draw();
          },
        },
      );
      return;
    }

    const chainAttackWasActive = uiState.chainAttack.active;
    expireChainAttack(uiState);
    if (chainAttackWasActive && !uiState.chainAttack.active) restoreChainAttackCamera();
    if (!uiState.chainAttack.active) clearChainAttackTimer();
    syncEndState();
    uiState.levelSets = levelSetsFor(levelPack);
    uiState.progress = progress;
    uiState.nextLevelIndex = nextUnfinishedLevelIndex(levelPack, progress);
    uiState.selectedLevelSetIndex = selectedLevelSetIndex;
    uiState.audioSettings = audioSettings;
    const currentStage = root.querySelector<HTMLElement>('.board-stage');
    uiState.viewportSize = currentStage ? readStageSize(currentStage) : lastStageSize;

    renderGame(root, state, camera, {
      onTilePress(tileId, traceId) {
        if (endStateFor(state)) {
          return;
        }

        const chainAttackWasActive = uiState.chainAttack.active;
        const result = resolveAppTilePress(state, uiState, tileId);
        if (result.kind !== 'ignored') {
          uiState.eventStartedAt = hasVisibleTimedFeedback(result) ? Date.now() : null;
        }
        if (!uiState.chainAttack.active) clearChainAttackTimer();
        if (chainAttackWasActive && !uiState.chainAttack.active) restoreChainAttackCamera();
        if (
          !chainAttackWasActive ||
          result.kind === 'bad-collision' ||
          result.kind === 'shove-heartbreak' ||
          result.kind === 'chain-miss'
        ) {
          maybeStartCameraMoment(result);
        }
        playMoveSounds(result, audio);
        scheduleAnimationCleanup(result);
        draw();
      },
      onBoardMiss(point) {
        if (!uiState.chainAttack.active) return;

        const result = resolveChainAttackMiss(state, point);
        uiState.eventStartedAt = hasVisibleTimedFeedback(result) ? Date.now() : null;
        clearChainAttackTimer();
        endChainAttack(uiState);
        restoreChainAttackCamera();
        maybeStartCameraMoment(result);
        playMoveSounds(result, audio);
        scheduleAnimationCleanup(result);
        draw();
      },
      onHintPress() {
        playUiTap();
        if (state.inventory.hints <= 0) return;

        const hint = findBestHint(state);
        state.inventory.hints -= 1;
        state.lastEvent = null;
        uiState.eventStartedAt = null;
        uiState.hintOverlay = hint;
        void audio.play('hint');
        scheduleAnimationCleanup();
        draw();
      },
      onChainAttackPress() {
        playUiTap();
        if (state.inventory.chainAttacks <= 0) return;

        state.inventory.chainAttacks -= 1;
        startSuperHintChainAttack();
        draw();
      },
      onResetPress() {
        playUiTap();
        resetLevel();
        draw();
      },
      onLevelSelectPress() {
        playUiTap();
        uiState.levelSelectOpen = !uiState.levelSelectOpen;
        uiState.settingsOpen = false;
        uiState.scoreGuideOpen = false;
        selectedLevelSetIndex = setIndexForLevel(levelPack, nextUnfinishedLevelIndex(levelPack, progress));
        draw();
      },
      onLevelSelect(levelIndex) {
        playUiTap();
        selectLevel(levelIndex);
        draw();
      },
      onNextLevelPress() {
        playUiTap();
        selectLevel(Math.min(levelPack.length - 1, currentLevelIndex + 1));
        draw();
      },
      onSettingsPress() {
        playUiTap();
        uiState.settingsOpen = !uiState.settingsOpen;
        uiState.levelSelectOpen = false;
        uiState.scoreGuideOpen = false;
        draw();
      },
      onScoreGuidePress() {
        playUiTap();
        uiState.scoreGuideOpen = true;
        uiState.settingsOpen = false;
        uiState.levelSelectOpen = false;
        draw();
      },
      onThemeToggle() {
        playUiTap();
        uiState.theme = uiState.theme === 'dark' ? 'light' : 'dark';
        saveAudioSettings(audioSettings, uiState.theme);
        draw();
      },
      onAudioSettingChange(kind, value) {
        playUiTap();
        audioSettings = { ...audioSettings, [kind]: value };
        audio.setVolumes(audioSettings);
        saveAudioSettings(audioSettings, uiState.theme ?? 'dark');
        draw();
      },
      onLevelSetPrevious() {
        playUiTap();
        selectedLevelSetIndex = Math.max(0, selectedLevelSetIndex - 1);
        draw();
      },
      onLevelSetNext() {
        playUiTap();
        selectedLevelSetIndex = Math.min(levelSetsFor(levelPack).length - 1, selectedLevelSetIndex + 1);
        draw();
      },
      onTitleMenuPress() {
        playUiTap();
        screen = 'menu';
        menuStarted = true;
        uiState.levelSelectOpen = false;
        uiState.settingsOpen = false;
        uiState.scoreGuideOpen = false;
        resetTransientUi();
        resetCamera();
        startMenuMusic();
        draw();
      },
      onOverlayClose() {
        playUiTap();
        uiState.levelSelectOpen = false;
        uiState.settingsOpen = false;
        uiState.scoreGuideOpen = false;
        draw();
      },
    }, uiState);

    const stage = root.querySelector<HTMLElement>('.board-stage');
    if (stage) {
      if (fitCameraOnNextGameDraw) {
        fitCameraOnNextGameDraw = false;
        if (fitCameraToCurrentTileMap(stage)) {
          renderCamera(root, camera);
        }
      }
      attachBoardInput(stage, camera, {
        onCameraChange() {
          renderCamera(root, camera);
        },
      });
    }
  };

  if (screen === 'game') startLevelMusic();
  draw();

  function playUiTap() {
    void audio.play('uiTap');
  }
}

function cleanupFinishedAnimations(state: GameState): void {
  const now = Date.now();

  for (const tile of state.tiles) {
    if (tile.status !== 'exiting' || !tile.exitStartedAt) continue;
    if (now - tile.exitStartedAt < tileExitDurationMs) continue;

    tile.status = 'removed';
  }
}

function eventDurationFor(result?: MoveResult): number {
  if (result?.kind === 'bad-collision' || result?.kind === 'shove-heartbreak' || result?.kind === 'chain-miss') {
    return collisionFeedbackDurationMs;
  }
  if (hasRestoredHeartReward(result)) return heartRestoreDurationMs;

  return eventPopDurationMs;
}

function hasVisibleTimedFeedback(result?: MoveResult | null): boolean {
  if (!result || result.kind === 'ignored') return false;
  if ('score' in result && result.score) return true;
  if (result.kind === 'lucky' || isImpactEvent(result)) return true;
  return 'rewards' in result && Boolean(result.rewards?.length);
}

function fitCameraToDisplayedTileMap(
  state: GameState,
  camera: CameraState,
  viewportSize: { width: number; height: number },
): void {
  const boardWidth = state.level.columns * cellSize - gap;
  const boardHeight = state.level.rows * cellSize - gap;
  Object.assign(camera, cameraForDisplayedTilesFit(state, boardWidth, boardHeight, viewportSize.width, viewportSize.height));
}

function hasRestoredHeartReward(result?: MoveResult | null): boolean {
  return Boolean(
    result &&
      'rewards' in result &&
      result.rewards?.some((reward) => reward.grantedPowerUp === 'heart'),
  );
}

function isImpactEvent(
  event: MoveResult | null,
): event is Extract<MoveResult, { kind: 'bad-collision' | 'shove-heartbreak' | 'chain-miss' }> {
  return event?.kind === 'bad-collision' || event?.kind === 'shove-heartbreak' || event?.kind === 'chain-miss';
}

function cameraForDisplayedTilesFit(
  state: GameState,
  boardWidth: number,
  boardHeight: number,
  viewportWidth: number,
  viewportHeight: number,
): CameraState {
  const displayedTiles = state.tiles.filter((tile) => tile.status === 'active' || tile.status === 'exiting');
  if (displayedTiles.length === 0) return cameraForBoardFit(boardWidth, boardHeight, viewportWidth, viewportHeight);

  const left = Math.min(...displayedTiles.map((tile) => tile.column * cellSize));
  const right = Math.max(...displayedTiles.map((tile) => tile.column * cellSize + (cellSize - gap)));
  const top = Math.min(...displayedTiles.map((tile) => tile.row * cellSize));
  const bottom = Math.max(...displayedTiles.map((tile) => tile.row * cellSize + (cellSize - gap)));
  const fitCamera = cameraForBoardFit(right - left, bottom - top, viewportWidth, viewportHeight);
  const center = {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
  };

  return {
    x: -(center.x - boardWidth / 2) * fitCamera.scale,
    y: -(center.y - boardHeight / 2) * fitCamera.scale,
    scale: fitCamera.scale,
  };
}

function displayedTilesFitCurrentCamera(
  state: GameState,
  camera: CameraState,
  boardWidth: number,
  boardHeight: number,
  viewportWidth: number,
  viewportHeight: number,
): boolean {
  const displayedTiles = state.tiles.filter((tile) => tile.status === 'active' || tile.status === 'exiting');
  if (displayedTiles.length === 0) return true;

  const tileSize = cellSize - gap;
  const left = Math.min(...displayedTiles.map((tile) => tile.column * cellSize));
  const right = Math.max(...displayedTiles.map((tile) => tile.column * cellSize + tileSize));
  const top = Math.min(...displayedTiles.map((tile) => tile.row * cellSize));
  const bottom = Math.max(...displayedTiles.map((tile) => tile.row * cellSize + tileSize));
  const padding = 12;

  const screenLeft = viewportWidth / 2 + camera.x + camera.scale * (left - boardWidth / 2);
  const screenRight = viewportWidth / 2 + camera.x + camera.scale * (right - boardWidth / 2);
  const screenTop = viewportHeight / 2 + camera.y + camera.scale * (top - boardHeight / 2);
  const screenBottom = viewportHeight / 2 + camera.y + camera.scale * (bottom - boardHeight / 2);

  return (
    screenLeft >= padding &&
    screenRight <= viewportWidth - padding &&
    screenTop >= padding &&
    screenBottom <= viewportHeight - padding
  );
}

function eventAnchorFor(state: GameState, result: MoveResult): { x: number; y: number } | null {
  if (result.kind === 'chain-miss') return result.point;
  if (result.kind !== 'bad-collision' && result.kind !== 'shove-heartbreak') return null;

  const tileIds = [...result.tileIds, result.hitTileId];
  const tiles = tileIds
    .map((tileId) => state.tiles.find((tile) => tile.id === tileId))
    .filter((tile): tile is NonNullable<(typeof state.tiles)[number]> => Boolean(tile));

  if (tiles.length === 0) return null;

  return {
    x: tiles.reduce((sum, tile) => sum + tile.column * cellSize + (cellSize - gap) / 2, 0) / tiles.length,
    y: tiles.reduce((sum, tile) => sum + tile.row * cellSize + (cellSize - gap) / 2, 0) / tiles.length,
  };
}

function nextTileCleanupDelay(state: GameState): number {
  const now = Date.now();
  const remainingDelays = state.tiles
    .filter((tile) => tile.status === 'exiting' && tile.exitStartedAt)
    .map((tile) => tileExitDurationMs - (now - tile.exitStartedAt!));

  return Math.max(1, Math.min(...remainingDelays, tileExitDurationMs) + 1);
}

function createAppUiState(): RenderUiState {
  return {
    hintOverlay: null,
    chainAttack: { active: false, chains: [], endsAt: null },
    endState: null,
    endStateStartedAt: null,
    hideComputedEndState: false,
    eventStartedAt: null,
    currentLevelIndex: 0,
    levels: levelPack.map((level) => ({ id: level.id, title: level.title })),
    levelSelectOpen: false,
    settingsOpen: false,
    scoreGuideOpen: false,
    theme: 'dark',
  };
}

function endStateFor(state: GameState): RenderUiState['endState'] {
  if (state.hearts !== 'infinite' && state.hearts <= 0) return 'lose';
  if (state.tiles.length > 0 && state.tiles.every((tile) => tile.status === 'removed')) return 'clear';
  return null;
}

function createLevelState(levelIndex: number): GameState {
  const nextState = createGameState(getLevelByIndex(levelIndex));
  applyLocalE2EInventory(nextState);
  return nextState;
}

const settingsStorageKey = 'pixelsGoSettings';
const defaultAudioSettings: AudioVolumes = { sfx: 0.5, music: 0.5 };

function loadAudioSettings(): AudioVolumes {
  if (typeof window === 'undefined') return defaultAudioSettings;

  try {
    const settings = JSON.parse(window.localStorage.getItem(settingsStorageKey) ?? '{}') as Partial<
      AudioVolumes & { theme: 'dark' | 'light' }
    >;

    return {
      sfx: normalizeSettingVolume(settings.sfx, defaultAudioSettings.sfx),
      music: normalizeSettingVolume(settings.music, defaultAudioSettings.music),
    };
  } catch {
    window.localStorage.removeItem(settingsStorageKey);
    return defaultAudioSettings;
  }
}

function loadThemeSetting(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';

  try {
    const settings = JSON.parse(window.localStorage.getItem(settingsStorageKey) ?? '{}') as {
      theme?: 'dark' | 'light';
    };

    return settings.theme === 'light' ? 'light' : 'dark';
  } catch {
    window.localStorage.removeItem(settingsStorageKey);
    return 'dark';
  }
}

function saveAudioSettings(audioSettings: AudioVolumes, theme: 'dark' | 'light'): void {
  if (typeof window === 'undefined') return;

  window.localStorage.setItem(settingsStorageKey, JSON.stringify({ ...audioSettings, theme }));
}

function normalizeSettingVolume(value: unknown, fallback = 0.5): number {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return fallback;

  return Math.max(0, Math.min(1, numberValue));
}

// Keeps slow-earned power-ups testable without affecting the file-based itch build.
function applyLocalE2EInventory(state: GameState): void {
  if (typeof window === 'undefined' || window.location.hostname !== '127.0.0.1') return;

  const rawInventory = window.localStorage.getItem('pixelsGoE2EInventory');
  if (!rawInventory) return;

  try {
    const inventory = JSON.parse(rawInventory) as Partial<GameState['inventory']>;
    const hints = Number(inventory.hints);
    const chainAttacks = Number(inventory.chainAttacks);

    if (Number.isFinite(hints)) state.inventory.hints = Math.max(0, Math.floor(hints));
    if (Number.isFinite(chainAttacks)) state.inventory.chainAttacks = Math.max(0, Math.floor(chainAttacks));
  } catch {
    window.localStorage.removeItem('pixelsGoE2EInventory');
  }
}

function resolveAppTilePress(
  state: GameState,
  uiState: RenderUiState,
  tileId: string,
): MoveResult {
  uiState.hintOverlay = null;

  if (!uiState.chainAttack.active) {
    return resolveTileTap(state, tileId);
  }

  expireChainAttack(uiState);
  if (!uiState.chainAttack.active) {
    return resolveTileTap(state, tileId);
  }

  const markedChain = uiState.chainAttack.chains.find((chain) => chain.tileIds.includes(tileId));
  if (!markedChain) {
    endChainAttack(uiState);
    return resolveChainAttackMiss(state, tileCenterFor(state, tileId));
  }

  const result = resolveTileTap(state, markedChain.tileIds[0]);

  if (result.kind === 'bad-collision' || result.kind === 'shove-heartbreak') {
    endChainAttack(uiState);
    return result;
  }

  refreshChainAttack(state, uiState);
  return result;
}

function tileCenterFor(state: GameState, tileId: string): { x: number; y: number } {
  const tile = state.tiles.find((item) => item.id === tileId);
  if (!tile) {
    return {
      x: (state.level.columns * cellSize - gap) / 2,
      y: (state.level.rows * cellSize - gap) / 2,
    };
  }

  return {
    x: tile.column * cellSize + (cellSize - gap) / 2,
    y: tile.row * cellSize + (cellSize - gap) / 2,
  };
}

function refreshChainAttack(state: GameState, uiState: RenderUiState): void {
  if (!uiState.chainAttack.active) return;

  const chains = findCurrentChains(state);
  uiState.chainAttack = {
    active: chains.length > 0,
    chains,
    endsAt: chains.length > 0 ? uiState.chainAttack.endsAt : null,
  };
}

function expireChainAttack(uiState: RenderUiState): void {
  const endsAt = uiState.chainAttack.endsAt;
  if (!uiState.chainAttack.active || !endsAt || Date.now() < endsAt) return;

  endChainAttack(uiState);
}

function endChainAttack(uiState: RenderUiState): void {
  uiState.chainAttack = { active: false, chains: [], endsAt: null };
}

function playMoveSounds(result: MoveResult, audio: ReturnType<typeof createAudioManager>): void {
  if (result.kind !== 'ignored' && result.kind !== 'chain-miss') void audio.play('tileSlide');
  const sound = soundForMove(result);
  if (sound) void audio.play(sound);
  playRewardSounds(result, audio);
}

function playRewardSounds(result: MoveResult, audio: ReturnType<typeof createAudioManager>): void {
  if (!('rewards' in result) || !result.rewards) return;

  result.rewards.forEach((reward, index) => {
    if (index === 0) {
      void audio.play(soundForReward(reward.grantedPowerUp));
      return;
    }

    setTimeout(() => {
      void audio.play(soundForReward(reward.grantedPowerUp));
    }, index * shoveContactSoundGapMs);
  });
}

function soundForReward(reward: PowerUpKind): SoundId {
  if (reward === 'hint') return 'hint';
  if (reward === 'chainAttack') return 'chainAttack';
  return 'powerupHeart';
}

function soundForMove(result: MoveResult): SoundId | null {
  if (result.kind === 'bad-collision' || result.kind === 'shove-heartbreak') {
    return 'heartBreak';
  }
  if (result.kind === 'lucky') return 'luckyReveal';
  if (result.kind === 'shove-clear') return 'shoveClear';
  return null;
}
