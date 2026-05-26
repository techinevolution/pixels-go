import { describe, expect, it, vi } from 'vitest';
import { createGameState, resolveTileTap } from '../game/engine';
import { basicExitLevel, shoveClearLevel } from '../game/fixtures';
import type { LevelDefinition } from '../game/types';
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
    expect(root.querySelector<HTMLElement>('[data-tile-index="0"]')?.style.getPropertyValue('--arrow')).toBe(
      '#ff4f5f',
    );
  });

  it('animates exiting tiles off the board and keeps them out of pointer interaction', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    resolveTileTap(state, 'solo-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const tile = root.querySelector<HTMLButtonElement>('[data-tile-index="0"]');
    expect(tile?.classList.contains('tile--exiting')).toBe(true);
    expect(tile?.style.getPropertyValue('--exit-x')).toBe('304px');
    expect(tile?.style.getPropertyValue('--exit-y')).toBe('0px');
    expect(tile?.disabled).toBe(true);
  });

  it('does not interpolate raw tile ids into board HTML attributes', () => {
    const root = document.createElement('main');
    const state = createGameState({
      ...basicExitLevel,
      tiles: [{ id: 'bad" onclick="alert(1)', row: 1, column: 1, direction: 'right' }],
    });
    const onTilePress = vi.fn();

    renderGame(root, state, createCamera(), {
      onTilePress,
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });
    root.querySelector<HTMLButtonElement>('.tile')?.click();

    expect(root.querySelector('.tile')?.hasAttribute('onclick')).toBe(false);
    expect(onTilePress).toHaveBeenCalledWith('bad" onclick="alert(1)');
  });

  it('renders a hint as a blue ghost overlay instead of an event popup', () => {
    const root = document.createElement('main');
    const state = createGameState(shoveClearLevel);

    renderGame(
      root,
      state,
      createCamera(),
      {
        onTilePress: vi.fn(),
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
      },
      {
        hintOverlay: { kind: 'shove-clear', tileIds: ['push-right', 'shove-right-a', 'shove-right-b'] },
        chainAttack: { active: false, chains: [] },
      },
    );

    expect(root.querySelector('.hint-overlay')).not.toBeNull();
    expect(root.querySelectorAll('.hint-marker')).toHaveLength(3);
    expect(root.querySelector('.event-pop')).toBeNull();
    expect(root.textContent).not.toContain('SHOVE CLEAR!');
    expect(root.textContent).not.toContain('CLEAR!');
    expect(root.textContent).not.toContain('LUCKY!');
  });

  it('marks current Chain Attack tiles and frames the active mode', () => {
    const root = document.createElement('main');
    const state = createGameState(shoveClearLevel);

    renderGame(
      root,
      state,
      createCamera(),
      {
        onTilePress: vi.fn(),
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
      },
      {
        hintOverlay: null,
        chainAttack: {
          active: true,
          chains: [{ kind: 'shove-clear', tileIds: ['push-right', 'shove-right-a', 'shove-right-b'] }],
        },
      },
    );

    expect(root.querySelector('.board-stage--chain-attack')).not.toBeNull();
    expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);
    expect(root.querySelector('.chain-attack-overlay')?.textContent).toContain('CHAIN ATTACK');
  });

  it('gives shoved tiles the same exit travel so they keep their spacing', () => {
    const root = document.createElement('main');
    const state = createGameState(shoveClearLevel);
    resolveTileTap(state, 'push-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const exitDistances = Array.from(root.querySelectorAll<HTMLElement>('.tile--exiting')).map((tile) =>
      tile.style.getPropertyValue('--exit-x'),
    );

    expect(exitDistances).toEqual(['360px', '360px', '360px']);
  });

  it('plays Chain Attack from the app: start, clear a marked chain, then end when no chains remain', async () => {
    vi.resetModules();
    vi.doMock('../game/fixtures', async () => ({
      ...((await vi.importActual('../game/fixtures')) as object),
      firstPlayableLevel: shoveClearLevel,
    }));
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    expect(root.querySelector('[data-action="chain"]')?.textContent).toContain('1');

    root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.click();
    expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);

    root.querySelector<HTMLButtonElement>('.tile--chain-marked')?.click();

    expect(root.querySelectorAll('.tile--exiting')).toHaveLength(3);
    expect(root.querySelector('.board-stage--chain-attack')).toBeNull();

    vi.doUnmock('../game/fixtures');
  });

  it('ends Chain Attack on a bad unmarked miss and shows normal failure feedback', async () => {
    vi.resetModules();
    vi.doMock('../game/fixtures', async () => ({
      ...((await vi.importActual('../game/fixtures')) as object),
      firstPlayableLevel: chainAttackMissLevel,
    }));
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.click();
    expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);

    root.querySelector<HTMLButtonElement>('[data-tile-index="3"]')?.click();

    expect(root.querySelector('.board-stage--chain-attack')).toBeNull();
    expect(root.querySelector('.event-pop--break')?.textContent).toContain('CLACK!');

    vi.doUnmock('../game/fixtures');
  });

  it('keeps Chain Attack active for the first 15 seconds and expires it automatically', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-26T00:00:00Z'));
    vi.resetModules();
    vi.doMock('../game/fixtures', async () => ({
      ...((await vi.importActual('../game/fixtures')) as object),
      firstPlayableLevel: shoveClearLevel,
    }));

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.click();
      expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);

      vi.advanceTimersByTime(10_000);
      expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);

      vi.advanceTimersByTime(4_999);
      expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);

      vi.advanceTimersByTime(1);

      expect(root.querySelector('.board-stage--chain-attack')).toBeNull();
      expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(0);
    } finally {
      vi.doUnmock('../game/fixtures');
      vi.useRealTimers();
    }
  });
});

const chainAttackMissLevel: LevelDefinition = {
  id: 'chain-attack-miss',
  title: 'Chain Attack Miss',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'push-right', row: 1, column: 0, direction: 'right' },
    { id: 'shove-right-a', row: 1, column: 1, direction: 'right' },
    { id: 'shove-right-b', row: 1, column: 2, direction: 'right' },
    { id: 'bad-right', row: 2, column: 0, direction: 'right' },
    { id: 'bad-left', row: 2, column: 2, direction: 'left' },
  ],
};

function stubAudioPlayback(): void {
  Object.defineProperty(window.HTMLMediaElement.prototype, 'play', {
    configurable: true,
    value: vi.fn(() => Promise.resolve()),
  });
}
