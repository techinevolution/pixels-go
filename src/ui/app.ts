import { createGameState, resolveTileTap } from '../game/engine';
import { firstPlayableLevel } from '../game/fixtures';
import { findBestHint, findCurrentChains } from '../game/solver';
import { createCamera } from './camera';
import { attachBoardInput } from './input';
import { renderCamera, renderGame } from './render';

export function startApp(root: HTMLElement): void {
  const state = createGameState(firstPlayableLevel);
  const camera = createCamera();

  const draw = () => {
    renderGame(root, state, camera, {
      onTilePress(tileId) {
        resolveTileTap(state, tileId);
        draw();
      },
      onHintPress() {
        if (state.inventory.hints <= 0) return;

        const hint = findBestHint(state);
        state.inventory.hints -= 1;
        if (hint) state.lastEvent = hint;
        draw();
      },
      onChainAttackPress() {
        if (state.inventory.chainAttacks <= 0) return;

        state.inventory.chainAttacks -= 1;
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
