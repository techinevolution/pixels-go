import { createGameState, resolveTileTap } from '../game/engine';
import { createAudioManager, type SoundId } from '../game/audio';
import { getLevelByIndex, levelPack } from '../game/levelPack';
import { findBestHint, findCurrentChains } from '../game/solver';
import type { GameState, MoveResult } from '../game/types';
import { createCamera } from './camera';
import { attachBoardInput } from './input';
import { renderCamera, renderGame, type RenderUiState } from './render';

const chainAttackDurationMs = 15_000;
const tileExitDurationMs = 480;
const eventPopDurationMs = 950;
const shoveContactSoundGapMs = 70;

export function startApp(root: HTMLElement): void {
  let currentLevelIndex = 0;
  let state = createLevelState(currentLevelIndex);
  const uiState = createAppUiState();
  const camera = createCamera();
  const audio = createAudioManager({ basePath: './audio/' });
  let chainAttackTimer: ReturnType<typeof setTimeout> | null = null;
  let cleanupTimer: ReturnType<typeof setTimeout> | null = null;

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
      expireChainAttack(uiState);
      draw();
    }, Math.max(0, endsAt - Date.now()));
  };

  const scheduleAnimationCleanup = () => {
    if (cleanupTimer) clearTimeout(cleanupTimer);

    cleanupTimer = setTimeout(() => {
      cleanupTimer = null;
      cleanupFinishedAnimations(state);
      draw();
    }, Math.max(tileExitDurationMs, eventPopDurationMs));
  };

  const resetCamera = () => {
    Object.assign(camera, createCamera());
  };

  const resetTransientUi = () => {
    uiState.hintOverlay = null;
    uiState.chainAttack = { active: false, chains: [], endsAt: null };
    state.lastEvent = null;
    clearChainAttackTimer();
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
  };

  const resetLevel = () => {
    state = createLevelState(currentLevelIndex);
    uiState.levelSelectOpen = false;
    uiState.settingsOpen = false;
    resetTransientUi();
    resetCamera();
  };

  const selectLevel = (levelIndex: number) => {
    currentLevelIndex = Math.max(0, Math.min(levelPack.length - 1, levelIndex));
    uiState.currentLevelIndex = currentLevelIndex;
    uiState.settingsOpen = false;
    resetLevel();
  };

  const draw = () => {
    expireChainAttack(uiState);
    if (!uiState.chainAttack.active) clearChainAttackTimer();

    renderGame(root, state, camera, {
      onTilePress(tileId) {
        const result = resolveAppTilePress(state, uiState, tileId);
        if (!uiState.chainAttack.active) clearChainAttackTimer();
        playMoveSounds(result, audio);
        scheduleAnimationCleanup();
        draw();
      },
      onHintPress() {
        if (state.inventory.hints <= 0) return;

        const hint = findBestHint(state);
        state.inventory.hints -= 1;
        state.lastEvent = null;
        uiState.hintOverlay = hint;
        void audio.play('hint');
        scheduleAnimationCleanup();
        draw();
      },
      onChainAttackPress() {
        if (state.inventory.chainAttacks <= 0) return;

        state.inventory.chainAttacks -= 1;
        state.lastEvent = null;
        uiState.hintOverlay = null;
        uiState.chainAttack = {
          active: true,
          chains: findCurrentChains(state),
          endsAt: Date.now() + chainAttackDurationMs,
        };
        refreshChainAttack(state, uiState);
        scheduleChainAttackExpiration();
        void audio.play('chainAttack');
        scheduleAnimationCleanup();
        draw();
      },
      onResetPress() {
        resetLevel();
        draw();
      },
      onLevelSelectPress() {
        uiState.levelSelectOpen = !uiState.levelSelectOpen;
        draw();
      },
      onLevelSelect(levelIndex) {
        selectLevel(levelIndex);
        draw();
      },
      onSettingsPress() {
        uiState.settingsOpen = !uiState.settingsOpen;
        uiState.levelSelectOpen = false;
        draw();
      },
      onThemeToggle() {
        uiState.theme = uiState.theme === 'dark' ? 'light' : 'dark';
        draw();
      },
    }, uiState);

    const stage = root.querySelector<HTMLElement>('.board-stage');
    if (stage) {
      attachBoardInput(stage, camera, {
        onCameraChange() {
          renderCamera(root, camera);
        },
      });
    }
  };

  draw();
}

function cleanupFinishedAnimations(state: GameState): void {
  const now = Date.now();

  for (const tile of state.tiles) {
    if (tile.status !== 'exiting' || !tile.exitStartedAt) continue;
    if (now - tile.exitStartedAt < tileExitDurationMs) continue;

    tile.status = 'removed';
  }

  state.lastEvent = null;
}

function createAppUiState(): RenderUiState {
  return {
    hintOverlay: null,
    chainAttack: { active: false, chains: [], endsAt: null },
    currentLevelIndex: 0,
    levels: levelPack.map((level) => ({ id: level.id, title: level.title })),
    levelSelectOpen: false,
    settingsOpen: false,
    theme: 'dark',
  };
}

function createLevelState(levelIndex: number): GameState {
  const state = createGameState(getLevelByIndex(levelIndex));
  grantFirstPlayableDemoChainAttack(state);
  return state;
}

function grantFirstPlayableDemoChainAttack(state: GameState): void {
  state.inventory.chainAttacks = Math.max(state.inventory.chainAttacks, 1);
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
  const result = resolveTileTap(state, markedChain ? markedChain.tileIds[0] : tileId);

  if (result.kind === 'bad-collision' || result.kind === 'shove-heartbreak') {
    endChainAttack(uiState);
    return result;
  }

  refreshChainAttack(state, uiState);
  return result;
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
  const sound = soundForMove(result);
  if (sound) void audio.play(sound);

  if (result.kind !== 'shove-clear') return;

  for (let index = 1; index < result.tileIds.length; index += 1) {
    setTimeout(() => {
      void audio.play('tileClear');
    }, index * shoveContactSoundGapMs);
  }
}

function soundForMove(result: MoveResult): SoundId | null {
  if (result.kind === 'bad-collision' || result.kind === 'shove-heartbreak') return 'badCollision';
  if (result.kind === 'lucky') return 'luckyReveal';
  if (result.kind === 'shove-clear') return 'shoveClear';
  if (result.kind === 'clear') return 'tileClear';
  return null;
}
