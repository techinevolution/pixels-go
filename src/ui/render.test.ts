import { describe, expect, it, vi } from 'vitest';
import { createGameState, resolveTileTap } from '../game/engine';
import { basicExitLevel } from '../game/fixtures';
import { createCamera } from './camera';
import { renderGame } from './render';

describe('renderGame', () => {
  it('renders the HUD, dots, and color-coded tiles from game state', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.hud__brand')?.textContent).toContain('ARROW TILES');
    expect(root.querySelectorAll('.dot')).toHaveLength(state.level.rows * state.level.columns);
    expect(root.querySelector<HTMLElement>('[data-tile-id="solo-right"]')?.style.getPropertyValue('--arrow')).toBe(
      '#ff4f5f',
    );
  });

  it('fades exiting tiles and keeps them out of pointer interaction', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    resolveTileTap(state, 'solo-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const tile = root.querySelector<HTMLButtonElement>('[data-tile-id="solo-right"]');
    expect(tile?.classList.contains('tile--exiting')).toBe(true);
    expect(tile?.disabled).toBe(true);
  });
});
