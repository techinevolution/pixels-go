import { createGameState, resolveTileTap } from '../game/engine';
import { createAudioManager, type SoundId } from '../game/audio';
import { firstPlayableLevel } from '../game/fixtures';
import { findBestHint, findCurrentChains } from '../game/solver';
import type { GameState, MoveResult } from '../game/types';
import { createCamera } from './camera';
import { attachBoardInput } from './input';
import { renderCamera, renderGame, type RenderUiState } from './render';

const chainAttackDurationMs = 10_000;

export function startApp(root: HTMLElement): void {
  const state = createGameState(firstPlayableLevel);
  const uiState = createAppUiState();
  const camera = createCamera();
  const audio = createAudioManager({ basePath: './audio/' });
  grantFirstPlayableDemoChainAttack(state);

  const draw = () => {
    expireChainAttack(uiState);

    renderGame(root, state, camera, {
      onTilePress(tileId) {
        const result = resolveAppTilePress(state, uiState, tileId);
        const sound = soundForMove(result);
        if (sound) void audio.play(sound);
        draw();
      },
      onHintPress() {
        if (state.inventory.hints <= 0) return;

        const hint = findBestHint(state);
        state.inventory.hints -= 1;
        state.lastEvent = null;
        uiState.hintOverlay = hint;
        void audio.play('hint');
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
        void audio.play('chainAttack');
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

function createAppUiState(): RenderUiState {
  return {
    hintOverlay: null,
    chainAttack: { active: false, chains: [], endsAt: null },
  };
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

function soundForMove(result: MoveResult): SoundId | null {
  if (result.kind === 'bad-collision' || result.kind === 'shove-heartbreak') return 'badCollision';
  if (result.kind === 'lucky') return 'luckyReveal';
  if (result.kind === 'shove-clear') return 'shoveClear';
  if (result.kind === 'clear') return 'tileClear';
  return null;
}
