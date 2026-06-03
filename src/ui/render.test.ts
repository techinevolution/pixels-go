import { describe, expect, it, vi } from 'vitest';
import { createGameState, resolveTileTap } from '../game/engine';
import { basicCollisionLevel, basicExitLevel, luckyLevel, shoveClearLevel, shoveFailLevel } from '../game/fixtures';
import { progressStorageKey } from '../game/progression';
import type { LevelDefinition } from '../game/types';
import { createCamera } from './camera';
import { renderGame } from './render';

describe('renderGame', () => {
  it('renders the floating HUD, hidden grid, and color-coded tiles from game state', () => {
    const root = document.createElement('main');
    const state = createGameState({
      ...basicExitLevel,
      tiles: [{ ...basicExitLevel.tiles[0], paletteColor: '#f4a261' }],
    });
    state.score = 150;

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.hud__brand')).toBeNull();
    expect(root.querySelector('.hud__score')?.textContent).toContain('150');
    expect(root.querySelector('.hud__score-value')?.textContent).toBe('150');
    expect(root.querySelector('.hud__score-label')?.textContent).toBe('SCORE');
    expect(root.querySelectorAll('.hud-heart svg')).toHaveLength(3);
    expect(root.querySelectorAll('.hud-heart--full .hud-heart__glass-center')).toHaveLength(3);
    expect(root.querySelectorAll('.hud-heart--full .hud-heart__red')).toHaveLength(9);
    expect(root.querySelector('.hud__hearts')?.textContent).not.toContain('♥');
    expect(root.querySelector('[data-action="hint"]')).not.toBeNull();
    expect(root.querySelector('[data-action="hint"]')?.textContent).toContain('x0');
    expect(root.querySelector('[data-action="hint"]')?.getAttribute('disabled')).toBe('');
    expect(root.querySelector('[data-action="chain"]')).not.toBeNull();
    expect(root.querySelector('[data-action="chain"]')?.textContent).toContain('x0');
    expect(root.querySelector('[data-action="chain"]')?.getAttribute('disabled')).toBe('');
    expect(root.querySelectorAll('.dot')).toHaveLength(0);
    expect(root.querySelector<HTMLElement>('[data-tile-index="0"]')?.style.getPropertyValue('--arrow')).toBe(
      '#fff8e8',
    );
    expect(root.querySelector<HTMLElement>('[data-tile-index="0"]')?.style.getPropertyValue('--tile-fill')).toBe(
      '#f4a261',
    );
  });

  it('renders a player-controlled resume overlay after mobile browser restore', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onResumeAudioPress = vi.fn();

    renderGame(
      root,
      state,
      createCamera(),
      {
        onTilePress: vi.fn(),
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
        onResumeAudioPress,
      },
      { hintOverlay: null, chainAttack: { active: false, chains: [] }, resumeAudioOpen: true },
    );

    expect(root.querySelector('.resume-panel')?.textContent).toContain('PAUSED');
    expect(root.querySelector('.resume-panel')?.textContent).toContain('CONTINUE');

    root.querySelector<HTMLButtonElement>('[data-action="resume-audio"]')?.click();

    expect(onResumeAudioPress).toHaveBeenCalledTimes(1);
  });

  it('renders empty and restored hearts from the same glass heart family', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    state.hearts = 2;
    state.lastEvent = {
      kind: 'clear',
      tileIds: [basicExitLevel.tiles[0].id],
      rewards: [{ tileId: basicExitLevel.tiles[0].id, powerUp: 'heart', grantedPowerUp: 'heart' }],
    };

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    }, { hintOverlay: null, chainAttack: { active: false, chains: [] }, viewportSize: { width: 272, height: 160 } });

    expect(root.querySelectorAll('.hud-heart--full')).toHaveLength(1);
    expect(root.querySelectorAll('.hud-heart--restored')).toHaveLength(1);
    expect(root.querySelectorAll('.hud-heart--empty')).toHaveLength(1);
    expect(root.querySelectorAll('.hud-heart--empty .hud-heart__empty')).toHaveLength(3);
    expect(root.querySelectorAll('.hud-heart--restored .hud-heart__green')).toHaveLength(3);
  });

  it('renders the streak meter vertically with the current multiplier', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    state.streak.count = 75;
    state.streak.meter = 19;

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.hud__streak-count')?.textContent).toBe('6x');
    expect(root.querySelector<HTMLElement>('.hud__meter span')?.style.height).toBe('76%');
  });

  it('fits photo tile material to the fixed board grid like the mask editor', () => {
    const root = document.createElement('main');
    const photoLevel: LevelDefinition = {
      ...basicExitLevel,
      rows: 5,
      columns: 5,
      photoImageUrl: './level-art/test-ball.png',
      tiles: [
        { id: 'photo-a', row: 1, column: 1, direction: 'right' },
        { id: 'photo-b', row: 2, column: 3, direction: 'left' },
      ],
    };
    const state = createGameState(photoLevel);

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const tile = root.querySelector<HTMLElement>('[data-tile-index="0"]');

    expect(tile?.style.getPropertyValue('--tile-photo-width')).toBe('272px');
    expect(tile?.style.getPropertyValue('--tile-photo-height')).toBe('272px');
    expect(tile?.style.getPropertyValue('--tile-photo-x')).toBe('-56px');
    expect(tile?.style.getPropertyValue('--tile-photo-y')).toBe('-56px');
    expect(tile?.style.getPropertyValue('--tile-fill')).toBe('var(--board-empty-bg)');
  });

  it('uses the fixed board grid for the full-photo build reveal after level clear', () => {
    const root = document.createElement('main');
    const photoLevel: LevelDefinition = {
      ...basicExitLevel,
      rows: 5,
      columns: 5,
      photoImageUrl: './level-art/test-ball.png',
      tiles: [
        { id: 'photo-a', row: 1, column: 1, direction: 'right' },
        { id: 'photo-b', row: 2, column: 3, direction: 'left' },
      ],
    };
    const state = createGameState(photoLevel);
    state.tiles.forEach((tile) => {
      tile.status = 'removed';
    });

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const reveal = root.querySelector<HTMLElement>('.photo-reveal');
    const firstPiece = root.querySelector<HTMLElement>('.photo-reveal__piece');
    const fullPhoto = root.querySelector<HTMLElement>('.photo-reveal__full');

    expect(reveal?.style.left).toBe('0px');
    expect(reveal?.style.width).toBe('272px');
    expect(root.querySelectorAll('.photo-reveal__piece')).toHaveLength(64);
    expect(firstPiece?.style.backgroundSize).toBe('272px 272px');
    expect(fullPhoto?.style.backgroundImage).toContain('test-ball.png');
    expect(root.querySelector<HTMLElement>('.end-banner--clear')?.style.animationDelay).toBe('0ms');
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
    expect(root.querySelector('.event-pop')).toBeNull();
    expect(root.textContent).not.toContain('CLEAR!');
  });

  it('renders score popups at the map exit point after a scoring clear', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    resolveTileTap(state, 'solo-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const scorePop = root.querySelector<HTMLElement>('.score-pop');

    expect(scorePop?.textContent).toContain('+50');
    expect(scorePop?.classList.contains('score-pop--bold')).toBe(false);
    expect(scorePop?.style.left).toBe('272px');
    expect(scorePop?.style.top).toBe('80px');
  });

  it('keeps score popups visible when tiles exit through the bottom of the map', () => {
    const root = document.createElement('main');
    const state = createGameState({
      id: 'bottom-exit',
      title: 'Bottom Exit',
      rows: 3,
      columns: 5,
      hearts: 3,
      tiles: [{ id: 'solo-down', row: 1, column: 1, direction: 'down' }],
    });
    resolveTileTap(state, 'solo-down');

    renderGame(
      root,
      state,
      createCamera(),
      {
        onTilePress: vi.fn(),
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
      },
      { hintOverlay: null, chainAttack: { active: false, chains: [] }, viewportSize: { width: 272, height: 160 } },
    );

    const scorePop = root.querySelector<HTMLElement>('.score-pop');

    expect(scorePop?.textContent).toContain('+50');
    expect(scorePop?.style.left).toBe('80px');
    expect(scorePop?.style.top).toBe('126px');
  });

  it('renders one text popup for a Bonus clear instead of duplicating the label', () => {
    const root = document.createElement('main');
    const state = createGameState(luckyLevel);
    resolveTileTap(state, 'lucky-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.score-pop')?.textContent).toContain('BONUS!! +150');
    expect(root.querySelector('.event-pop--lucky')).toBeNull();
    expect(root.textContent?.match(/BONUS!!/g)).toHaveLength(1);
  });

  it('pulses the bottom score when scoring feedback is visible', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    resolveTileTap(state, 'solo-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.hud__score')?.classList.contains('hud__score--pulse')).toBe(true);
  });

  it('renders separate light-bulb Hint and lightning Chain skill buttons', () => {
    const root = document.createElement('main');
    const state = createGameState({ ...basicExitLevel, powerUps: true, startingInventory: { hints: 1, chainAttacks: 1 } });

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const hintButton = root.querySelector<HTMLElement>('[data-action="hint"]');
    const chainButton = root.querySelector<HTMLElement>('[data-action="chain"]');

    expect(hintButton?.textContent).toContain('x1');
    expect(hintButton?.querySelector('.hud__bulb')).not.toBeNull();
    expect(hintButton?.querySelector('.hud__bulb-glass')).not.toBeNull();
    expect(hintButton?.querySelector('.hud__bulb-base')).not.toBeNull();
    expect(hintButton?.querySelector('.hud__bulb-ray')).toBeNull();
    expect(chainButton?.textContent).toContain('x1');
    expect(chainButton?.querySelector('.hud__bolt')).not.toBeNull();
  });

  it('bumps tiles on a bad collision without removing them', () => {
    const root = document.createElement('main');
    const state = createGameState(basicCollisionLevel);
    resolveTileTap(state, 'blocked-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const source = root.querySelector<HTMLElement>('[data-tile-index="0"]');
    const blocker = root.querySelector<HTMLElement>('[data-tile-index="1"]');

    expect(source?.classList.contains('tile--collision-mover')).toBe(true);
    expect(source?.classList.contains('tile--collision-source')).toBe(true);
    expect(source?.style.getPropertyValue('--bump-x')).toBe('18px');
    expect(source?.style.getPropertyValue('--bump-y')).toBe('0px');
    expect(source?.hasAttribute('disabled')).toBe(false);
    expect(blocker?.classList.contains('tile--collision-hit')).toBe(true);
    expect(blocker?.classList.contains('tile--collision-blocker')).toBe(true);
    expect(blocker?.hasAttribute('disabled')).toBe(false);
  });

  it('renders one non-blocking heart break overlay and shake class for a bad collision', () => {
    const root = document.createElement('main');
    const state = createGameState(basicCollisionLevel);
    resolveTileTap(state, 'blocked-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.game-shell--impact')).not.toBeNull();
    expect(root.querySelectorAll('.heart-break')).toHaveLength(1);
    expect(root.querySelectorAll('.heart-break__half')).toHaveLength(2);
    expect(root.querySelectorAll('.heart-break__half svg')).toHaveLength(2);
    expect(root.querySelectorAll('.heart-break__half .hud-heart__blue-deep')).toHaveLength(2);
    expect(root.querySelector('.heart-break')?.textContent).not.toContain('♥');
    expect(root.querySelector<HTMLElement>('.heart-break')?.style.pointerEvents).toBe('none');
  });

  it('keeps CLACK above the broken heart on impact feedback', () => {
    const root = document.createElement('main');
    const state = createGameState(basicCollisionLevel);
    resolveTileTap(state, 'blocked-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const clackTop = Number.parseFloat(root.querySelector<HTMLElement>('.event-pop--break')?.style.top ?? '0');
    const heartTop = Number.parseFloat(root.querySelector<HTMLElement>('.heart-break')?.style.top ?? '0');

    expect(heartTop - clackTop).toBeGreaterThanOrEqual(80);
  });

  it('bumps the whole shove line on a failed shove without removing tiles', () => {
    const root = document.createElement('main');
    const state = createGameState(shoveFailLevel);
    resolveTileTap(state, 'push-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelectorAll('.tile--collision-mover')).toHaveLength(3);
    expect(root.querySelectorAll('.tile--collision-hit')).toHaveLength(1);
    expect(root.querySelectorAll('.tile--exiting')).toHaveLength(0);
    expect(root.querySelectorAll('.tile[disabled]')).toHaveLength(0);
  });

  it('renders one heart break overlay for a failed shove collision', () => {
    const root = document.createElement('main');
    const state = createGameState(shoveFailLevel);
    resolveTileTap(state, 'push-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.game-shell--impact')).not.toBeNull();
    expect(root.querySelectorAll('.heart-break')).toHaveLength(1);
    expect(root.querySelectorAll('.heart-break__half')).toHaveLength(2);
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
    expect(onTilePress).toHaveBeenCalledWith('bad" onclick="alert(1)', expect.any(Number));
  });

  it('keeps a rendered tile button bound to the tile id it was rendered with', () => {
    const root = document.createElement('main');
    const state = createGameState({
      ...basicExitLevel,
      rows: 2,
      columns: 2,
      tiles: [
        { id: 'first-rendered-tile', row: 0, column: 0, direction: 'right' },
        { id: 'second-rendered-tile', row: 1, column: 0, direction: 'right' },
      ],
    });
    const onTilePress = vi.fn();

    renderGame(root, state, createCamera(), {
      onTilePress,
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const firstRenderedButton = root.querySelector<HTMLButtonElement>('[data-row="0"][data-column="0"]');
    state.tiles.reverse();
    firstRenderedButton?.click();

    expect(onTilePress).toHaveBeenCalledWith('first-rendered-tile', expect.any(Number));
  });

  it('moves a tile from pointer release even when the browser does not send click', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onTilePress = vi.fn();

    renderGame(root, state, createCamera(), {
      onTilePress,
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const tile = root.querySelector<HTMLButtonElement>('.tile');
    dispatchPointer(tile, 'pointerdown', { clientX: 40, clientY: 40, pointerId: 1 });
    dispatchPointer(tile, 'pointerup', { clientX: 40, clientY: 40, pointerId: 1 });

    expect(onTilePress).toHaveBeenCalledWith('solo-right', expect.any(Number));
  });

  it('moves a tile when pointer release is delivered to the board after tile press', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onTilePress = vi.fn();

    renderGame(root, state, createCamera(), {
      onTilePress,
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const tile = root.querySelector<HTMLButtonElement>('.tile');
    const stage = root.querySelector<HTMLElement>('.board-stage');
    dispatchPointer(tile, 'pointerdown', { clientX: 40, clientY: 40, pointerId: 1 });
    dispatchPointer(stage, 'pointerup', { clientX: 48, clientY: 40, pointerId: 1 });

    expect(onTilePress).toHaveBeenCalledWith('solo-right', expect.any(Number));
  });

  it('does not move a tile when pointer release finishes an active board drag', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onTilePress = vi.fn();

    renderGame(root, state, createCamera(), {
      onTilePress,
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const tile = root.querySelector<HTMLButtonElement>('.tile');
    const stage = root.querySelector<HTMLElement>('.board-stage');
    dispatchPointer(tile, 'pointerdown', { clientX: 40, clientY: 40, pointerId: 1 });
    stage?.dispatchEvent(new CustomEvent('board-drag-gesture', { detail: { active: true } }));
    dispatchPointer(tile, 'pointerup', { clientX: 80, clientY: 40, pointerId: 1 });

    expect(onTilePress).not.toHaveBeenCalled();
  });

  it('does not move a tile from the browser click after holding a completed board drag', () => {
    vi.useFakeTimers();
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onTilePress = vi.fn();

    try {
      renderGame(root, state, createCamera(), {
        onTilePress,
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
      });

      const tile = root.querySelector<HTMLButtonElement>('.tile');
      const stage = root.querySelector<HTMLElement>('.board-stage');
      dispatchPointer(tile, 'pointerdown', { clientX: 40, clientY: 40, pointerId: 1 });
      stage?.dispatchEvent(new CustomEvent('board-drag-gesture', { detail: { active: true } }));
      vi.advanceTimersByTime(2_000);
      dispatchPointer(tile, 'pointerup', { clientX: 80, clientY: 40, pointerId: 1 });
      tile?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 80, clientY: 40 }));

      expect(onTilePress).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not move a tile from the browser click after a held drag releases on the board', () => {
    vi.useFakeTimers();
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onTilePress = vi.fn();

    try {
      renderGame(root, state, createCamera(), {
        onTilePress,
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
      });

      const tile = root.querySelector<HTMLButtonElement>('.tile');
      const stage = root.querySelector<HTMLElement>('.board-stage');
      dispatchPointer(tile, 'pointerdown', { clientX: 40, clientY: 40, pointerId: 1 });
      stage?.dispatchEvent(new CustomEvent('board-drag-gesture', { detail: { active: true } }));
      vi.advanceTimersByTime(2_000);
      dispatchPointer(stage, 'pointerup', { clientX: 80, clientY: 40, pointerId: 1 });
      tile?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 80, clientY: 40 }));

      expect(onTilePress).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not route a board click to a tile after a held drag release', () => {
    vi.useFakeTimers();
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onTilePress = vi.fn();

    try {
      renderGame(root, state, createCamera(), {
        onTilePress,
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
      });

      const tile = root.querySelector<HTMLButtonElement>('.tile');
      const stage = root.querySelector<HTMLElement>('.board-stage');
      const originalElementsFromPoint = document.elementsFromPoint;
      Object.defineProperty(document, 'elementsFromPoint', {
        configurable: true,
        value: vi.fn(() => (tile ? [tile] : [])),
      });

      dispatchPointer(tile, 'pointerdown', { clientX: 40, clientY: 40, pointerId: 1 });
      stage?.dispatchEvent(new CustomEvent('board-drag-gesture', { detail: { active: true } }));
      vi.advanceTimersByTime(2_000);
      dispatchPointer(stage, 'pointerup', { clientX: 80, clientY: 40, pointerId: 1 });
      stage?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 80, clientY: 40 }));

      expect(onTilePress).not.toHaveBeenCalled();
      Object.defineProperty(document, 'elementsFromPoint', {
        configurable: true,
        value: originalElementsFromPoint,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a tile press alive if the board redraws before pointer release', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onTilePress = vi.fn();
    const callbacks = {
      onTilePress,
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    };

    renderGame(root, state, createCamera(), callbacks);

    const pressedTile = root.querySelector<HTMLButtonElement>('.tile');
    dispatchPointer(pressedTile, 'pointerdown', { clientX: 40, clientY: 40, pointerId: 1 });

    renderGame(root, state, createCamera(), callbacks);

    const redrawnTile = root.querySelector<HTMLButtonElement>('.tile');
    dispatchPointer(redrawnTile, 'pointerup', { clientX: 40, clientY: 40, pointerId: 1 });

    expect(onTilePress).toHaveBeenCalledWith('solo-right', expect.any(Number));
  });

  it('routes popup-layer clicks to the active tile underneath', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    state.lastEvent = {
      kind: 'clear',
      tileIds: ['solo-right'],
      score: { points: 50, label: '+50', bold: false, exitTileIds: ['solo-right'], multiplier: 1 },
    };
    const onTilePress = vi.fn();

    renderGame(root, state, createCamera(), {
      onTilePress,
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const eventPop = root.querySelector<HTMLElement>('.score-pop');
    const tile = root.querySelector<HTMLButtonElement>('.tile');
    const originalElementsFromPoint = document.elementsFromPoint;
    const elementsFromPoint = vi.fn(() => [eventPop!, tile!]);
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: elementsFromPoint,
    });

    eventPop?.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 10, clientY: 10 }));

    expect(onTilePress).toHaveBeenCalled();
    expect(onTilePress.mock.calls[0][0]).toBe('solo-right');
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: originalElementsFromPoint,
    });
  });

  it('routes near Chain Attack misses to the closest marked tile within the forgiving radius', () => {
    const root = document.createElement('main');
    const state = createGameState(shoveClearLevel);
    const onTilePress = vi.fn();

    renderGame(
      root,
      state,
      createCamera(),
      {
        onTilePress,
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

    const stage = root.querySelector<HTMLElement>('.board-stage');
    const tile = root.querySelector<HTMLElement>('[data-row="1"][data-column="0"]');
    mockElementRect(tile, { left: 40, top: 80, width: 48, height: 48 });

    stage?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 92, clientY: 104 }));

    expect(onTilePress).toHaveBeenCalled();
    expect(onTilePress.mock.calls[0][0]).toBe('push-right');
  });

  it('does not route near misses outside Chain Attack', () => {
    const root = document.createElement('main');
    const state = createGameState(shoveClearLevel);
    const onTilePress = vi.fn();

    renderGame(root, state, createCamera(), {
      onTilePress,
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const stage = root.querySelector<HTMLElement>('.board-stage');
    const tile = root.querySelector<HTMLElement>('[data-row="1"][data-column="0"]');
    mockElementRect(tile, { left: 40, top: 80, width: 48, height: 48 });

    stage?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 92, clientY: 104 }));

    expect(onTilePress).not.toHaveBeenCalled();
  });

  it('reports empty Chain Attack misses as board points', () => {
    const root = document.createElement('main');
    const state = createGameState(shoveClearLevel);
    const onBoardMiss = vi.fn();

    renderGame(
      root,
      state,
      createCamera(),
      {
        onTilePress: vi.fn(),
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
        onBoardMiss,
      },
      {
        hintOverlay: null,
        chainAttack: {
          active: true,
          chains: [{ kind: 'shove-clear', tileIds: ['push-right', 'shove-right-a', 'shove-right-b'] }],
        },
      },
    );

    const stage = root.querySelector<HTMLElement>('.board-stage');
    const board = root.querySelector<HTMLElement>('.board');
    mockElementRect(board, { left: 40, top: 80, width: 272, height: 160 });

    stage?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 220, clientY: 180 }));

    expect(onBoardMiss).toHaveBeenCalledWith({ x: 180, y: 100 });
  });

  it('continues an existing event popup animation after a redraw', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-26T00:00:00Z'));

    try {
      const root = document.createElement('main');
      const state = createGameState(basicCollisionLevel);
      resolveTileTap(state, 'blocked-right');

      vi.advanceTimersByTime(520);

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
          chainAttack: { active: false, chains: [] },
          eventStartedAt: new Date('2026-05-26T00:00:00Z').getTime(),
        },
      );

      expect(root.querySelector<HTMLElement>('.event-pop')?.style.animationDelay).toBe('-520ms');
    } finally {
      vi.useRealTimers();
    }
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
    expect(root.querySelector<HTMLElement>('.hint-marker')?.style.left).toBe('24px');
    expect(root.querySelector<HTMLElement>('.hint-marker')?.style.top).toBe('80px');
    expect(root.querySelector('.event-pop')).toBeNull();
    expect(root.textContent).not.toContain('SHOVE CLEAR!');
    expect(root.textContent).not.toContain('CLEAR!');
    expect(root.textContent).not.toContain('BONUS!!');
  });

  it('renders collected charged rewards as a pixel badge', () => {
    const root = document.createElement('main');
    const state = createGameState({
      ...basicExitLevel,
      tiles: [{ ...basicExitLevel.tiles[0], charged: true, pendingPowerUp: 'hint' }],
    });

    resolveTileTap(state, 'solo-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.reward-badge')?.textContent).toContain('HINT +1');
    expect(root.querySelector('.reward-badge--hint')).not.toBeNull();
  });

  it('renders a centered heart restore cut-in when a heart reward heals the player', () => {
    const root = document.createElement('main');
    const state = createGameState({
      ...basicExitLevel,
      tiles: [{ ...basicExitLevel.tiles[0], charged: true, pendingPowerUp: 'heart' }],
    });
    state.hearts = 2;

    resolveTileTap(state, 'solo-right');

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    const restore = root.querySelector('.heart-restore');
    expect(restore).not.toBeNull();
    expect(restore?.textContent).toContain('RESTORED!');
    expect(root.querySelectorAll('.heart-restore__half')).toHaveLength(2);
    expect(root.querySelectorAll('.heart-restore__half svg')).toHaveLength(2);
    expect(root.querySelector('.heart-restore__whole svg')).not.toBeNull();
    expect(root.querySelector('.heart-restore__whole .hud-heart__green')).not.toBeNull();
    expect(root.querySelector('.heart-restore__whole')?.textContent).not.toContain('♥');
    expect(root.querySelectorAll('.heart--restored')).toHaveLength(1);
    expect(root.querySelector('.reward-badge--heart')).toBeNull();
  });

  it('renders a level clear banner while keeping retry and level selection available', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    state.tiles[0].status = 'removed';
    state.score = 250;

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
      onResetPress: vi.fn(),
      onLevelSelectPress: vi.fn(),
    });

    expect(root.querySelector('.end-banner--clear')?.textContent).toContain('LEVEL CLEAR');
    expect(root.querySelector('.end-banner--clear')?.textContent).toContain('SCORE 250');
    expect(root.querySelector('.end-banner--clear')?.textContent).toContain('BEST 250');
    expect(root.querySelector('.hud__score')).toBeNull();
    expect(root.querySelector('[data-end-action="retry"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Select level"]')).not.toBeNull();
  });

  it('continues an existing level clear banner animation after a redraw', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-26T00:00:00Z'));

    try {
      const root = document.createElement('main');
      const state = createGameState(basicExitLevel);
      state.tiles[0].status = 'removed';

      vi.advanceTimersByTime(520);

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
          chainAttack: { active: false, chains: [] },
          endState: 'clear',
          endStateStartedAt: new Date('2026-05-26T00:00:00Z').getTime(),
        },
      );

      expect(root.querySelector<HTMLElement>('.end-banner--clear')?.style.animationDelay).toBe('-520ms');
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders a try again banner when a normal level runs out of hearts', () => {
    const root = document.createElement('main');
    const state = createGameState(basicCollisionLevel);
    state.hearts = 0;

    renderGame(root, state, createCamera(), {
      onTilePress: vi.fn(),
      onHintPress: vi.fn(),
      onChainAttackPress: vi.fn(),
    });

    expect(root.querySelector('.end-banner--lose')?.textContent).toContain('TRY AGAIN');
  });

  it('plays the specific collected reward sound from the app', async () => {
    vi.resetModules();
    mockLevelPack([
      {
        ...basicExitLevel,
        powerUps: true,
        tiles: [{ ...basicExitLevel.tiles[0], charged: true, pendingPowerUp: 'hint' }],
      },
    ]);
    const playedSources: string[] = [];

    class MockAudio {
      preload = '';
      loop = false;
      volume = 1;
      currentTime = 0;

      constructor(public src: string) {
        playedSources.push(src);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {}
    }

    vi.stubGlobal('Audio', MockAudio);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');

      startApp(root);
      root.querySelector<HTMLButtonElement>('.tile')?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(playedSources).toContain('./audio/sfx/powerup-collect.mp3');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.unstubAllGlobals();
    }
  });

  it('plays tile slide for tile clicks and heart break for crashes', async () => {
    vi.resetModules();
    mockLevelPack([basicCollisionLevel]);
    const playedSources: string[] = [];

    class MockAudio {
      preload = '';
      loop = false;

      constructor(public src: string) {
        playedSources.push(src);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {}
    }

    vi.stubGlobal('Audio', MockAudio);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');

      startApp(root);
      root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="1"]')?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(playedSources).toContain('./audio/sfx/tile-slide-01.mp3');
      expect(playedSources).toContain('./audio/sfx/heart-break.mp3');
      expect(playedSources).not.toContain('./audio/sfx/ui-tap.mp3');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.unstubAllGlobals();
    }
  });

  it('plays UI tap for HUD buttons only', async () => {
    vi.resetModules();
    mockLevelPack([basicExitLevel]);
    const playedSources: string[] = [];

    class MockAudio {
      preload = '';
      loop = false;

      constructor(public src: string) {
        playedSources.push(src);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {}
    }

    vi.stubGlobal('Audio', MockAudio);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');

      startApp(root);
      root.querySelector<HTMLButtonElement>('[data-action="level-select"]')?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(playedSources).toContain('./audio/sfx/ui-tap.mp3');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.unstubAllGlobals();
    }
  });

  it('starts from the title menu and switches music after Play', async () => {
    vi.resetModules();
    mockLevelPack([basicExitLevel]);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const playedSources: string[] = [];

    class MockAudio {
      preload = '';
      loop = false;

      constructor(public src: string) {
        playedSources.push(src);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {}
    }

    vi.stubGlobal('Audio', MockAudio);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');

      startApp(root, { showMenu: true });

      expect(root.querySelector('.menu-logo')?.getAttribute('aria-label')).toBe('Pixels Go!');
      expect(root.querySelector<HTMLImageElement>('.menu-logo img')?.src).toContain(
        '/menu-art/title-screen-logo.png',
      );
      expect(root.querySelector('[data-action="menu-play"]')).toBeNull();

      root.querySelector<HTMLButtonElement>('[data-action="menu-prime"]')?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(root.querySelector('[data-action="menu-play"]')?.textContent).toContain('PLAY');
      expect(playedSources).toContain('./audio/music/menu-once.mp3');

      root.querySelector<HTMLButtonElement>('[data-action="menu-play"]')?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(root.querySelector('.hud__score-value')?.textContent).toBe('0');
      expect(root.querySelector('.hud__score-label')?.textContent).toBe('SCORE');
      expect(root.querySelectorAll('.tile')).toHaveLength(1);
      expect(playedSources).toContain('./audio/music/game-loop-01.mp3');
    } finally {
      vi.restoreAllMocks();
      vi.doUnmock('../game/levelPack');
      vi.unstubAllGlobals();
    }
  });

  it('continues from the title menu to the next unfinished level', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicExitLevel, shoveClearLevel]);
    window.localStorage.clear();

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root, { showMenu: true });
      root.querySelector<HTMLButtonElement>('[data-action="menu-prime"]')?.click();
      root.querySelector<HTMLButtonElement>('[data-action="menu-play"]')?.click();
      expect(root.querySelector('[aria-label="Select level"]')?.textContent).toContain('LEVEL 1');

      root.querySelector<HTMLButtonElement>('.tile')?.click();
      vi.advanceTimersByTime(481);
      expect(root.querySelector('.end-banner--clear')?.textContent).toContain('LEVEL CLEAR');

      root.querySelector<HTMLButtonElement>('[data-end-action="title-menu"]')?.click();
      root.querySelector<HTMLButtonElement>('[data-action="menu-play"]')?.click();

      expect(root.querySelector('[aria-label="Select level"]')?.textContent).toContain('LEVEL 2');
      expect(root.querySelectorAll('.tile')).toHaveLength(3);
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
      window.localStorage.clear();
    }
  });

  it('moves to the next level from the level clear banner', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicExitLevel, shoveClearLevel]);
    window.localStorage.clear();

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      root.querySelector<HTMLButtonElement>('.tile')?.click();
      vi.advanceTimersByTime(481);

      expect(root.querySelector('.end-banner--clear')?.textContent).toContain('NEXT');

      root.querySelector<HTMLButtonElement>('[data-end-action="next"]')?.click();

      expect(root.querySelector('[aria-label="Select level"]')?.textContent).toContain('LEVEL 2');
      expect(root.querySelectorAll('.tile')).toHaveLength(3);
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
      window.localStorage.clear();
    }
  });

  it('renders gallery level select and retro sound settings from the title menu', async () => {
    vi.resetModules();
    mockLevelPack([basicExitLevel, shoveClearLevel]);
    window.localStorage.clear();
    window.localStorage.setItem(
      progressStorageKey,
      JSON.stringify({ completedLevelIds: ['basic-exit'], bestScores: { 'basic-exit': 350 } }),
    );

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root, { showMenu: true });
      root.querySelector<HTMLButtonElement>('[data-action="menu-prime"]')?.click();
      root.querySelector<HTMLButtonElement>('[data-action="level-select"]')?.click();

      expect(root.querySelector('.level-gallery')?.textContent).toContain('Set 1');
      expect(root.querySelector('.level-gallery__card--complete')?.textContent).toContain('LEVEL 1');
      expect(root.querySelector('.level-gallery__card--complete')?.textContent).toContain('BEST 350');
      expect(root.querySelectorAll('.level-gallery__mystery')[1]?.textContent).toContain('???');
      expect(root.querySelector('[data-action="level-set-prev"]')?.className).toContain('level-gallery__nav--prev');
      expect(root.querySelector('[data-action="level-set-next"]')?.className).toContain('level-gallery__nav--next');

      root.querySelector<HTMLButtonElement>('[data-action="overlay-close"]')?.click();
      root.querySelector<HTMLButtonElement>('[data-action="settings"]')?.click();
      expect(root.querySelector('[data-audio-kind="sfx"][data-audio-value="0.5"]')?.className).toContain(
        'volume-picker__button--active',
      );
      expect(root.querySelector('[data-audio-kind="music"][data-audio-value="0.5"]')?.className).toContain(
        'volume-picker__button--active',
      );
      root.querySelector<HTMLButtonElement>('[data-audio-kind="music"][data-audio-value="0.25"]')?.click();

      expect(root.querySelector('.settings-panel')?.textContent).toContain('SFX');
      expect(root.querySelector('.settings-panel')?.textContent).toContain('MUSIC');
      expect(root.querySelector('.settings-panel')?.textContent).not.toContain('SELECT LEVEL');
      expect(root.querySelector('[data-audio-kind="music"][data-audio-value="0.25"]')?.className).toContain(
        'volume-picker__button--active',
      );

      const touchVolume = new Event('pointerup', { bubbles: true, cancelable: true });
      Object.defineProperty(touchVolume, 'pointerType', { value: 'touch' });
      root.querySelector<HTMLButtonElement>('[data-audio-kind="sfx"][data-audio-value="0"]')?.dispatchEvent(touchVolume);

      expect(root.querySelector('[data-audio-kind="sfx"][data-audio-value="0"]')?.className).toContain(
        'volume-picker__button--active',
      );
    } finally {
      vi.doUnmock('../game/levelPack');
      window.localStorage.clear();
    }
  });

  it('plays level clear audio once when every tile is removed', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicExitLevel]);
    const playedSources: string[] = [];

    class MockAudio {
      preload = '';
      loop = false;
      volume = 1;
      currentTime = 0;

      constructor(public src: string) {
        playedSources.push(src);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {}
    }

    vi.stubGlobal('Audio', MockAudio);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');

      startApp(root);
      root.querySelector<HTMLButtonElement>('.tile')?.click();
      vi.advanceTimersByTime(481);
      vi.advanceTimersByTime(2_000);

      expect(root.querySelector('.end-banner--clear')?.textContent).toContain('LEVEL CLEAR');
      expect(playedSources.filter((source) => source === './audio/sfx/level-win.mp3')).toHaveLength(1);
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('fades out level music on clear and stays silent until the next level starts', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    mockLevelPack([basicExitLevel, shoveClearLevel]);
    const playedSources: string[] = [];
    const pausedSources: string[] = [];

    class MockAudio {
      preload = '';
      loop = false;
      volume = 1;
      currentTime = 0;

      constructor(public src: string) {}

      play(): Promise<void> {
        playedSources.push(this.src);
        return Promise.resolve();
      }

      pause(): void {
        pausedSources.push(this.src);
      }
    }

    vi.stubGlobal('Audio', MockAudio);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');

      startApp(root);
      expect(playedSources.filter((source) => source === './audio/music/game-loop-01.mp3')).toHaveLength(1);

      root.querySelector<HTMLButtonElement>('.tile')?.click();
      vi.advanceTimersByTime(481);
      vi.advanceTimersByTime(700);

      expect(playedSources.filter((source) => source === './audio/sfx/level-win.mp3')).toHaveLength(1);
      expect(pausedSources).toContain('./audio/music/game-loop-01.mp3');
      expect(playedSources.filter((source) => source === './audio/music/game-loop-01.mp3')).toHaveLength(1);

      root.querySelector<HTMLButtonElement>('[data-end-action="next"]')?.click();

      expect(playedSources.filter((source) => source === './audio/music/game-loop-01.mp3')).toHaveLength(2);
    } finally {
      vi.restoreAllMocks();
      vi.doUnmock('../game/levelPack');
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('shows Continue after returning to the page and resumes active music on tap', async () => {
    vi.resetModules();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    mockLevelPack([basicExitLevel]);
    const playedSources: string[] = [];

    class MockAudio {
      preload = '';
      loop = false;
      volume = 1;
      currentTime = 0;

      constructor(public src: string) {}

      play(): Promise<void> {
        playedSources.push(this.src);
        return Promise.resolve();
      }

      pause(): void {}
    }

    vi.stubGlobal('Audio', MockAudio);
    const visibilityState = vi.spyOn(document, 'visibilityState', 'get');

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');

      startApp(root);
      expect(playedSources.filter((source) => source === './audio/music/game-loop-01.mp3')).toHaveLength(1);

      visibilityState.mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
      expect(root.querySelector('.resume-panel')).toBeNull();

      visibilityState.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
      expect(root.querySelector('.resume-panel')?.textContent).toContain('CONTINUE');

      root.querySelector<HTMLButtonElement>('[data-action="resume-audio"]')?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(root.querySelector('.resume-panel')).toBeNull();
      expect(playedSources.filter((source) => source === './audio/music/game-loop-01.mp3')).toHaveLength(2);
    } finally {
      visibilityState.mockRestore();
      vi.restoreAllMocks();
      vi.doUnmock('../game/levelPack');
      vi.unstubAllGlobals();
    }
  });

  it('saves the level score as the best score when a level is completed', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicExitLevel]);
    window.localStorage.clear();

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      root.querySelector<HTMLButtonElement>('.tile')?.click();
      vi.advanceTimersByTime(481);

      const savedProgress = JSON.parse(window.localStorage.getItem(progressStorageKey) ?? '{}');
      expect(savedProgress).toMatchObject({
        completedLevelIds: ['basic-exit'],
        bestScores: { 'basic-exit': 50 },
      });
      expect(root.querySelector('.end-banner--clear')?.textContent).toContain('BEST 50');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
      window.localStorage.clear();
    }
  });

  it('keeps the app level clear banner animation from restarting on cleanup redraws', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicExitLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      root.querySelector<HTMLButtonElement>('.tile')?.click();

      vi.advanceTimersByTime(481);
      const banner = root.querySelector<HTMLElement>('.end-banner--clear');
      expect(banner?.style.animationDelay).toBe('0ms');

      vi.advanceTimersByTime(469);
      const redrawnBanner = root.querySelector<HTMLElement>('.end-banner--clear');
      expect(redrawnBanner?.textContent).toContain('LEVEL CLEAR');
      expect(redrawnBanner?.style.animationDelay).toBe('-469ms');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('plays out-of-hearts audio once when hearts reach zero', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicCollisionLevel]);
    const playedSources: string[] = [];

    class MockAudio {
      preload = '';

      constructor(public src: string) {
        playedSources.push(src);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }
    }

    vi.stubGlobal('Audio', MockAudio);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');

      startApp(root);
      for (let index = 0; index < 3; index += 1) {
        root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="1"]')?.click();
        vi.advanceTimersByTime(400);
      }
      vi.advanceTimersByTime(1_601);

      expect(root.querySelector('.end-banner--lose')?.textContent).toContain('TRY AGAIN');
      expect(playedSources.filter((source) => source === './audio/sfx/level-lose.mp3')).toHaveLength(1);
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('keeps CLACK feedback visible long enough to read', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicCollisionLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="1"]')?.click();
      expect(root.querySelector('.event-pop--break')?.textContent).toContain('CLACK!');

      vi.advanceTimersByTime(1_700);
      expect(root.querySelector('.event-pop--break')?.textContent).toContain('CLACK!');

      vi.advanceTimersByTime(301);
      expect(root.querySelector('.event-pop--break')).toBeNull();
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('continues impact tile and heart animations after redraws', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-26T00:00:00Z'));

    try {
      const root = document.createElement('main');
      const state = createGameState(basicCollisionLevel);
      resolveTileTap(state, 'blocked-right');

      vi.advanceTimersByTime(820);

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
          chainAttack: { active: false, chains: [] },
          eventStartedAt: new Date('2026-05-26T00:00:00Z').getTime(),
        },
      );

      expect(root.querySelector<HTMLElement>('.tile--collision-mover')?.style.animationDelay).toBe('-820ms');
      expect(root.querySelector<HTMLElement>('.tile--collision-hit')?.style.animationDelay).toBe('-820ms');
      expect(root.querySelector<HTMLElement>('.heart-break')?.style.animationDelay).toBe('-820ms');
    } finally {
      vi.useRealTimers();
    }
  });

  it('waits for the final CLACK animation before showing Try Again', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicCollisionLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      for (let index = 0; index < 3; index += 1) {
        root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="1"]')?.click();
        vi.advanceTimersByTime(400);
      }

      expect(root.querySelector('.event-pop--break')?.textContent).toContain('CLACK!');
      expect(root.querySelector('.end-banner--lose')).toBeNull();

      vi.advanceTimersByTime(1_599);
      expect(root.querySelector('.end-banner--lose')).toBeNull();

      vi.advanceTimersByTime(1);
      expect(root.querySelector('.end-banner--lose')?.textContent).toContain('TRY AGAIN');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('stops tile presses once Try Again is shown', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicCollisionLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      for (let index = 0; index < 3; index += 1) {
        root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="1"]')?.click();
        vi.advanceTimersByTime(400);
      }
      vi.advanceTimersByTime(1_601);

      const exhaustedMoveCount = root.querySelectorAll('.tile--collision-mover').length;
      expect(root.querySelector('.end-banner--lose')?.textContent).toContain('TRY AGAIN');
      expect(root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="1"]')?.disabled).toBe(true);

      root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="1"]')?.click();

      expect(root.querySelectorAll('.tile--collision-mover')).toHaveLength(exhaustedMoveCount);
      expect(root.querySelectorAll('.heart--empty')).toHaveLength(3);
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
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
    expect(root.querySelector('.chain-attack-overlay')?.textContent).toContain('CLICK THOSE CHAINS!');
  });

  it('renders reset and level selection controls', () => {
    const root = document.createElement('main');
    const state = createGameState(basicExitLevel);
    const onResetPress = vi.fn();
    const onLevelSelectPress = vi.fn();
    const onLevelSelect = vi.fn();
    const onSettingsPress = vi.fn();
    const onThemeToggle = vi.fn();
    const onScoreGuidePress = vi.fn();

    renderGame(
      root,
      state,
      createCamera(),
      {
        onTilePress: vi.fn(),
        onHintPress: vi.fn(),
        onChainAttackPress: vi.fn(),
        onResetPress,
        onLevelSelectPress,
        onLevelSelect,
        onSettingsPress,
        onThemeToggle,
        onScoreGuidePress,
      },
      {
        hintOverlay: null,
        chainAttack: { active: false, chains: [] },
        currentLevelIndex: 0,
        levels: [
          { id: 'level-01', title: 'Level One' },
          { id: 'level-02', title: 'Level Two' },
        ],
        levelSelectOpen: true,
        settingsOpen: true,
        theme: 'dark',
      },
    );

    root.querySelector<HTMLButtonElement>('[data-action="reset"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-action="level-select"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-level-index="1"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-action="settings"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-action="theme-toggle"]')?.click();
    root.querySelector<HTMLElement>('.settings-panel')?.querySelector<HTMLButtonElement>('[data-action="score-guide"]')?.click();

    expect(root.querySelector('[data-theme="dark"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Settings"]')).not.toBeNull();
    expect(root.querySelector('.settings-panel')?.textContent).toContain('LIGHT MODE');
    expect(root.querySelector('.settings-panel')?.textContent).toContain('RESET MAP');
    expect(root.querySelector('.settings-panel')?.textContent).toContain('SCORE GUIDE');
    expect(root.querySelector('.settings-panel')?.textContent).not.toContain('SELECT LEVEL');
    expect(root.querySelector('[aria-label="Select level"]')?.textContent).toContain('LEVEL 1');
    expect(root.querySelectorAll('[data-level-index]')).toHaveLength(2);
    expect(onResetPress).toHaveBeenCalledTimes(1);
    expect(onLevelSelectPress).toHaveBeenCalledTimes(1);
    expect(onLevelSelect).toHaveBeenCalledWith(1);
    expect(onSettingsPress).toHaveBeenCalledTimes(1);
    expect(onThemeToggle).toHaveBeenCalledTimes(1);
    expect(onScoreGuidePress).toHaveBeenCalledTimes(1);
  });

  it('opens the score guide from the app score button and settings menu', async () => {
    vi.resetModules();
    mockLevelPack([basicExitLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      root.querySelector<HTMLButtonElement>('[data-action="score-guide"]')?.click();

      expect(root.querySelector('.score-guide')?.textContent).toContain('SCORE GUIDE');
      expect(root.querySelector('.score-guide')?.textContent).toContain('8x');
      expect(root.querySelector('.score-guide__bonus-example')?.textContent).toContain('▶+▲');

      root.querySelector<HTMLButtonElement>('[data-action="overlay-close"]')?.click();
      root.querySelector<HTMLButtonElement>('[data-action="settings"]')?.click();
      root.querySelector<HTMLElement>('.settings-panel')?.querySelector<HTMLButtonElement>('[data-action="score-guide"]')?.click();

      expect(root.querySelector('.score-guide')?.textContent).toContain('Tile Clear');
    } finally {
      vi.doUnmock('../game/levelPack');
    }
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
    mockLevelPack([withChainAttack(largeShoveLevel)]);
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    expect(root.querySelector('[data-action="chain"]')?.textContent).toContain('x1');

    root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.click();
    expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);

    root.querySelector<HTMLButtonElement>('.tile--chain-marked')?.click();

    expect(root.querySelectorAll('.tile--exiting')).toHaveLength(3);
    expect(root.querySelector('.board-stage--chain-attack')).toBeNull();

    vi.doUnmock('../game/levelPack');
  });

  it('zooms out for Chain Attack and restores the camera when chains are gone', async () => {
    vi.resetModules();
    mockLevelPack([withChainAttack(largeShoveLevel)]);
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    mockStageRect(root, 500, 360);

    root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.click();

    expect(root.querySelector('.chain-attack-overlay')?.textContent).toContain('CLICK THOSE CHAINS!');
    expect(root.querySelector('.chain-attack-overlay')?.textContent).toContain('10');
    expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(0.32)');

    root.querySelector<HTMLButtonElement>('.tile--chain-marked')?.click();

    expect(root.querySelector('.board-stage--chain-attack')).toBeNull();
    expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');

    vi.doUnmock('../game/levelPack');
  });

  it('ends Chain Attack on a bad unmarked miss and shows normal failure feedback', async () => {
    vi.resetModules();
    mockLevelPack([withChainAttack(chainAttackMissLevel)]);
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.click();
    expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);

    root.querySelector<HTMLButtonElement>('[data-tile-index="3"]')?.click();

    expect(root.querySelector('.board-stage--chain-attack')).toBeNull();
    expect(root.querySelector('.event-pop--break')?.textContent).toContain('CLACK!');

    vi.doUnmock('../game/levelPack');
  });

  it('ends Chain Attack on an empty miss and shows collision feedback', async () => {
    vi.resetModules();
    mockLevelPack([withChainAttack(largeShoveLevel)]);
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    mockStageRect(root, 500, 360);
    root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.click();
    const board = root.querySelector<HTMLElement>('.board');
    mockElementRect(board, { left: 0, top: 0, width: 1336 * 0.32, height: 1336 * 0.32 });

    root
      .querySelector<HTMLElement>('.board-stage')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 500, clientY: 260 }));

    expect(root.querySelector('.board-stage--chain-attack')).toBeNull();
    expect(root.querySelector('.event-pop--break')?.textContent).toContain('CLACK!');
    expect(root.querySelectorAll('.heart--empty')).toHaveLength(1);
    expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1.25)');

    vi.doUnmock('../game/levelPack');
  });

  it('keeps Chain Attack active for the first 10 seconds and expires it automatically', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-26T00:00:00Z'));
    vi.resetModules();
    mockLevelPack([withChainAttack(largeShoveLevel)]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      mockStageRect(root, 500, 360);
      root.querySelector<HTMLButtonElement>('[data-action="chain"]')?.click();
      expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(0.32)');

      vi.advanceTimersByTime(9_999);
      expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(3);

      vi.advanceTimersByTime(1);

      expect(root.querySelector('.board-stage--chain-attack')).toBeNull();
      expect(root.querySelectorAll('.tile--chain-marked')).toHaveLength(0);
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('cleans up shove tiles while keeping shove clears text-free', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([shoveClearLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="0"]')?.click();
      expect(root.querySelectorAll('.tile--exiting')).toHaveLength(3);
      expect(root.querySelector('.event-pop')).toBeNull();
      expect(root.textContent).not.toContain('SHOVE CLEAR!');

      vi.advanceTimersByTime(481);

      expect(root.querySelectorAll('.tile--exiting')).toHaveLength(0);
      expect(root.querySelector('.event-pop')).toBeNull();

      vi.advanceTimersByTime(470);

      expect(root.querySelector('.event-pop')).toBeNull();
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('keeps score popup timing across tile cleanup redraws after a shove', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([shoveClearLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="0"]')?.click();

      expect(root.querySelector('.score-pop')?.textContent).toContain('SHOVE +175');
      expect(root.querySelector<HTMLElement>('.score-pop')?.style.animationDelay).toBe('0ms');

      vi.advanceTimersByTime(481);

      expect(root.querySelectorAll('.tile--exiting')).toHaveLength(0);
      expect(root.querySelector('.score-pop')?.textContent).toContain('SHOVE +175');
      expect(root.querySelector<HTMLElement>('.score-pop')?.style.animationDelay).toBe('-481ms');

      vi.advanceTimersByTime(470);

      expect(root.querySelector('.score-pop')).toBeNull();
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('does not zoom out for a shove when the remaining tiles already fit on screen', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([largeShoveLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      const stage = root.querySelector<HTMLElement>('.board-stage');
      Object.defineProperty(stage, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({ left: 0, top: 0, width: 1000, height: 700, right: 1000, bottom: 700, x: 0, y: 0, toJSON: () => ({}) }),
      });

      root.querySelector<HTMLButtonElement>('[data-row="12"][data-column="0"]')?.click();

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');

      vi.advanceTimersByTime(281);

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('starts a sparse large level centered on the current tile map', async () => {
    vi.resetModules();
    mockLevelPack([largeShoveLevel]);
    const stageRectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.classList.contains('board-stage')) {
        return rectFor({ left: 0, top: 0, width: 500, height: 360 });
      }

      return rectFor({ left: 0, top: 0, width: 0, height: 0 });
    });

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain(
        'translate(588px, -28px) scale(1)',
      );
    } finally {
      stageRectSpy.mockRestore();
      vi.doUnmock('../game/levelPack');
    }
  });

  it('starts a 16x16 board zoomed out enough for a narrow mobile iframe', async () => {
    vi.resetModules();
    mockLevelPack([mobileFullBoardLevel]);
    const stageRectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.classList.contains('board-stage')) {
        return rectFor({ left: 0, top: 0, width: 430, height: 740 });
      }

      return rectFor({ left: 0, top: 0, width: 0, height: 0 });
    });

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(0.426');
    } finally {
      stageRectSpy.mockRestore();
      vi.doUnmock('../game/levelPack');
    }
  });

  it('does not zoom out for a shove on a small visible board after manual zoom', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([shoveClearLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      mockStageRect(root, 1000, 700);
      const stage = root.querySelector<HTMLElement>('.board-stage');
      stage?.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          clientX: 500,
          clientY: 350,
          deltaY: -100,
        }),
      );

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1.08)');

      root.querySelector<HTMLButtonElement>('[data-row="1"][data-column="0"]')?.click();

      expect(root.querySelectorAll('.tile--exiting')).toHaveLength(3);
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1.08)');

      vi.advanceTimersByTime(281);

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1.08)');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('keeps the current camera for a shove even when remaining tiles are spread beyond the play area', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([wideDisplayedShoveLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      mockStageRect(root, 500, 360);

      root.querySelector<HTMLButtonElement>('[data-row="12"][data-column="0"]')?.click();

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');

      vi.advanceTimersByTime(281);

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('keeps the full board visible when a Lucky clear finishes the level', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([largeLuckyLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      mockStageRect(root, 500, 360);

      root.querySelector<HTMLButtonElement>('[data-row="7"][data-column="1"]')?.click();

      expect(root.querySelector('.score-pop')?.textContent).toContain('BONUS!!');
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');

      vi.advanceTimersByTime(1_000);

      expect(root.querySelector('.end-banner--clear')?.textContent).toContain('LEVEL CLEAR');
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(0.3804123711340206)');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('returns to a full-board camera when a level clears after manual zoom', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([basicExitLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      mockStageRect(root, 1000, 700);
      root.querySelector<HTMLElement>('.board-stage')?.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          clientX: 500,
          clientY: 350,
          deltaY: -100,
        }),
      );
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1.08)');

      root.querySelector<HTMLButtonElement>('.tile')?.click();
      vi.advanceTimersByTime(481);

      expect(root.querySelector('.end-banner--clear')?.textContent).toContain('LEVEL CLEAR');
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('translate(0px, 0px) scale(1)');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('zooms toward a bad collision and restores the camera after feedback', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([largeCollisionLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      mockStageRect(root, 500, 360);

      root.querySelector<HTMLButtonElement>('[data-row="7"][data-column="1"]')?.click();

      expect(root.querySelector('.event-pop')?.textContent).toContain('CLACK!');
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1.25)');

      vi.advanceTimersByTime(2001);

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('zooms toward a failed shove collision and restores the camera after feedback', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mockLevelPack([largeShoveFailLevel]);

    try {
      const { startApp } = await import('./app');
      const root = document.createElement('main');
      stubAudioPlayback();

      startApp(root);
      mockStageRect(root, 500, 360);

      root.querySelector<HTMLButtonElement>('[data-row="7"][data-column="1"]')?.click();

      expect(root.querySelector('.event-pop')?.textContent).toContain('CLACK!');
      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1.25)');

      vi.advanceTimersByTime(2001);

      expect(root.querySelector<HTMLElement>('.board')?.style.transform).toContain('scale(1)');
    } finally {
      vi.doUnmock('../game/levelPack');
      vi.useRealTimers();
    }
  });

  it('resets the current level from the app', async () => {
    vi.resetModules();
    mockLevelPack([basicExitLevel]);
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    root.querySelector<HTMLButtonElement>('.tile')?.click();
    expect(root.querySelectorAll('.tile--exiting')).toHaveLength(1);

    root.querySelector<HTMLButtonElement>('[data-action="settings"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-action="reset"]')?.click();

    expect(root.querySelectorAll('.tile--exiting')).toHaveLength(0);
    expect(root.querySelectorAll('.tile:not([disabled])')).toHaveLength(1);

    vi.doUnmock('../game/levelPack');
  });

  it('selects a different level from the app', async () => {
    vi.resetModules();
    mockLevelPack([basicExitLevel, shoveClearLevel]);
    window.localStorage.clear();
    window.localStorage.setItem(progressStorageKey, JSON.stringify({ completedLevelIds: ['basic-exit'], bestScores: {} }));
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    root.querySelector<HTMLButtonElement>('[data-action="level-select"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-level-index="1"]')?.click();

    expect(root.querySelector('[aria-label="Select level"]')?.textContent).toContain('LEVEL 2');
    expect(root.querySelectorAll('.tile')).toHaveLength(3);

    vi.doUnmock('../game/levelPack');
    window.localStorage.clear();
  });

  it('toggles settings and theme from the app', async () => {
    vi.resetModules();
    mockLevelPack([basicExitLevel]);
    const { startApp } = await import('./app');
    const root = document.createElement('main');
    stubAudioPlayback();

    startApp(root);
    root.querySelector<HTMLButtonElement>('[data-action="settings"]')?.click();
    expect(root.querySelector('.settings-panel')?.textContent).toContain('LIGHT MODE');

    root.querySelector<HTMLButtonElement>('[data-action="theme-toggle"]')?.click();
    expect(root.querySelector('[data-theme="light"]')).not.toBeNull();

    vi.doUnmock('../game/levelPack');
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

const largeShoveLevel: LevelDefinition = {
  id: 'large-shove',
  title: 'Large Shove',
  rows: 24,
  columns: 24,
  hearts: 3,
  tiles: [
    { id: 'large-push-right', row: 12, column: 0, direction: 'right' },
    { id: 'large-shove-right-a', row: 12, column: 1, direction: 'right' },
    { id: 'large-shove-right-b', row: 12, column: 2, direction: 'right' },
  ],
};

const mobileFullBoardLevel: LevelDefinition = {
  id: 'mobile-full-board',
  title: 'Mobile Full Board',
  rows: 16,
  columns: 16,
  hearts: 3,
  tiles: [
    { id: 'top-left', row: 0, column: 0, direction: 'right' },
    { id: 'bottom-right', row: 15, column: 15, direction: 'left' },
  ],
};

const wideDisplayedShoveLevel: LevelDefinition = {
  id: 'wide-displayed-shove',
  title: 'Wide Displayed Shove',
  rows: 24,
  columns: 24,
  hearts: 3,
  tiles: [
    { id: 'wide-push-right', row: 12, column: 0, direction: 'right' },
    { id: 'wide-shove-right-a', row: 12, column: 1, direction: 'right' },
    { id: 'wide-shove-right-b', row: 12, column: 2, direction: 'right' },
    { id: 'wide-active-right', row: 13, column: 10, direction: 'right' },
  ],
};

const largeLuckyLevel: LevelDefinition = {
  ...luckyLevel,
  id: 'large-lucky',
  title: 'Large Lucky',
  rows: 14,
  columns: 14,
  tiles: [
    { id: 'large-lucky-right', row: 7, column: 1, direction: 'right' },
    { id: 'large-lucky-up', row: 7, column: 5, direction: 'up' },
  ],
};

const largeCollisionLevel: LevelDefinition = {
  ...basicCollisionLevel,
  id: 'large-collision',
  title: 'Large Collision',
  rows: 14,
  columns: 14,
  tiles: [
    { id: 'large-blocked-right', row: 7, column: 1, direction: 'right' },
    { id: 'large-wall-left', row: 7, column: 5, direction: 'left' },
  ],
};

const largeShoveFailLevel: LevelDefinition = {
  ...shoveFailLevel,
  id: 'large-shove-fail',
  title: 'Large Shove Fail',
  rows: 14,
  columns: 14,
  tiles: [
    { id: 'large-push-right', row: 7, column: 1, direction: 'right' },
    { id: 'large-shove-right-a', row: 7, column: 2, direction: 'right' },
    { id: 'large-shove-right-b', row: 7, column: 3, direction: 'right' },
    { id: 'large-blocker-left', row: 7, column: 5, direction: 'left' },
  ],
};

function mockStageRect(root: HTMLElement, width: number, height: number): void {
  const stage = root.querySelector<HTMLElement>('.board-stage');
  mockElementRect(stage, { left: 0, top: 0, width, height });
}

function mockElementRect(
  element: HTMLElement | null,
  rect: { left: number; top: number; width: number; height: number },
): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => rectFor(rect),
  });
}

function rectFor(rect: { left: number; top: number; width: number; height: number }): DOMRect {
  return {
    ...rect,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    x: rect.left,
    y: rect.top,
    toJSON: () => ({}),
  } as DOMRect;
}

function dispatchPointer(
  target: HTMLElement | null,
  type: 'pointerdown' | 'pointerup',
  init: { clientX: number; clientY: number; pointerId: number },
): void {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    button: { value: 0 },
    clientX: { value: init.clientX },
    clientY: { value: init.clientY },
    pointerId: { value: init.pointerId },
  });
  target?.dispatchEvent(event);
}

function stubAudioPlayback(): void {
  Object.defineProperty(window.HTMLMediaElement.prototype, 'play', {
    configurable: true,
    value: vi.fn(() => Promise.resolve()),
  });
  Object.defineProperty(window.HTMLMediaElement.prototype, 'pause', {
    configurable: true,
    value: vi.fn(),
  });
}

function mockLevelPack(levels: LevelDefinition[]): void {
  vi.doMock('../game/levelPack', () => ({
    levelPack: levels,
    getLevelByIndex(index: number) {
      return levels[Math.max(0, Math.min(levels.length - 1, index))];
    },
  }));
}

function withChainAttack(level: LevelDefinition): LevelDefinition {
  return {
    ...level,
    powerUps: true,
    startingInventory: { chainAttacks: 1 },
  };
}
