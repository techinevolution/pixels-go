import { createGameState, resolveTileTap } from '../game/engine';
import { createAudioManager, type SoundId } from '../game/audio';
import { firstPlayableLevel } from '../game/fixtures';
import { findBestHint, findCurrentChains } from '../game/solver';
import type { MoveResult } from '../game/types';
import { createCamera } from './camera';
import { attachBoardInput } from './input';
import { renderCamera, renderGame } from './render';

export function startApp(root: HTMLElement): void {
  const state = createGameState(firstPlayableLevel);
  const camera = createCamera();
  const audio = createAudioManager({ basePath: './audio/' });

  const draw = () => {
    renderGame(root, state, camera, {
      onTilePress(tileId) {
        const result = resolveTileTap(state, tileId);
        const sound = soundForMove(result);
        if (sound) void audio.play(sound);
        draw();
      },
      onHintPress() {
        if (state.inventory.hints <= 0) return;

        const hint = findBestHint(state);
        state.inventory.hints -= 1;
        void audio.play('hint');
        if (hint) state.lastEvent = hint;
        draw();
      },
      onChainAttackPress() {
        if (state.inventory.chainAttacks <= 0) return;

        state.inventory.chainAttacks -= 1;
        void audio.play('chainAttack');
        const chain = findCurrentChains(state)[0];
        if (chain) state.lastEvent = chain;
        draw();
      },
    });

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

function soundForMove(result: MoveResult): SoundId | null {
  if (result.kind === 'bad-collision' || result.kind === 'shove-heartbreak') return 'badCollision';
  if (result.kind === 'lucky') return 'luckyReveal';
  if (result.kind === 'shove-clear') return 'shoveClear';
  if (result.kind === 'clear') return 'tileClear';
  return null;
}
