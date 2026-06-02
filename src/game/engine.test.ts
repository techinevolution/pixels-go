import { describe, expect, it } from 'vitest';
import { createGameState, previewTileTap, resolveTileTap } from './engine';
import {
  basicCollisionLevel,
  basicExitLevel,
  firstPlayableLevel,
  headOnCollisionLevel,
  luckyLevel,
  shoveClearLevel,
  shoveFailLevel,
  shoveGapFailLevel,
} from './fixtures';
import type { LevelDefinition } from './types';

describe('engine basic movement', () => {
  it('removes a tile when its path to the board edge is clear', () => {
    const state = createGameState(basicExitLevel);
    const result = resolveTileTap(state, 'solo-right');

    expect(result.kind).toBe('clear');
    expect(result).toMatchObject({ tileIds: ['solo-right'] });
    expect(result).toMatchObject({
      score: { points: 50, label: '+50', bold: false, exitTileIds: ['solo-right'] },
    });
    expect(state.score).toBe(50);
    expect(state.tiles.find((tile) => tile.id === 'solo-right')?.status).toBe('exiting');
    expect(state.hearts).toBe(3);
    expect(state.streak.count).toBe(1);
  });

  it('keeps the board intact and removes one heart on a bad collision', () => {
    const state = createGameState(basicCollisionLevel);
    const result = resolveTileTap(state, 'blocked-right');

    expect(result.kind).toBe('bad-collision');
    expect(result).toMatchObject({ hitTileId: 'wall-left' });
    expect(state.score).toBe(0);
    expect(state.hearts).toBe(2);
    expect(state.streak.count).toBe(0);
    expect(state.tiles.map((tile) => [tile.id, tile.status, tile.row, tile.column])).toEqual([
      ['blocked-right', 'active', 1, 1],
      ['wall-left', 'active', 1, 3],
    ]);
  });

  it('treats head-on opposite-direction single-tile collisions as bad collisions', () => {
    const state = createGameState(headOnCollisionLevel);
    const result = resolveTileTap(state, 'head-on-right');

    expect(result.kind).toBe('bad-collision');
    expect(result).toMatchObject({ tileIds: ['head-on-right'], hitTileId: 'head-on-left' });
    expect(state.hearts).toBe(2);
    expect(state.streak.count).toBe(0);
    expect(state.tiles.map((tile) => [tile.id, tile.status, tile.row, tile.column])).toEqual([
      ['head-on-right', 'active', 1, 1],
      ['head-on-left', 'active', 1, 2],
    ]);
  });

  it('clears both tiles on a lucky collision', () => {
    const state = createGameState(luckyLevel);
    const result = resolveTileTap(state, 'lucky-right');

    expect(result.kind).toBe('lucky');
    expect(result).toMatchObject({ tileIds: ['lucky-right', 'lucky-up'] });
    expect(result).toMatchObject({ score: { points: 150, label: 'BONUS!! +150', bold: true } });
    expect(state.score).toBe(150);
    expect(state.hearts).toBe(3);
    expect(state.streak.count).toBe(2);
    expect(state.tiles.map((tile) => [tile.id, tile.status])).toEqual([
      ['lucky-right', 'exiting'],
      ['lucky-up', 'exiting'],
    ]);
  });

  it('treats same-direction single-tile contact as a shove clear', () => {
    const state = createGameState(sameDirectionCollisionLevel);
    const result = resolveTileTap(state, 'same-right-a');

    expect(result.kind).toBe('shove-clear');
    expect(result).toMatchObject({ tileIds: ['same-right-a', 'same-right-b'] });
    expect(result).toMatchObject({ score: { points: 100, label: '+100', bold: false } });
    expect(state.hearts).toBe(3);
    expect(state.tiles.map((tile) => [tile.id, tile.status])).toEqual([
      ['same-right-a', 'exiting'],
      ['same-right-b', 'exiting'],
    ]);
  });

  it('clears a same-direction shove line when the line can exit', () => {
    const state = createGameState(shoveClearLevel);
    const result = resolveTileTap(state, 'push-right');

    expect(result.kind).toBe('shove-clear');
    expect(result).toMatchObject({ tileIds: ['push-right', 'shove-right-a', 'shove-right-b'] });
    expect(result).toMatchObject({ score: { points: 175, label: 'SHOVE +175', bold: true } });
    expect(state.score).toBe(175);
    expect(state.hearts).toBe(3);
    expect(state.streak.count).toBe(3);
    expect(state.tiles.map((tile) => [tile.id, tile.status])).toEqual([
      ['push-right', 'exiting'],
      ['shove-right-a', 'exiting'],
      ['shove-right-b', 'exiting'],
    ]);
  });

  it('keeps the score multiplier at 1x until 25 visible streak clears', () => {
    const state = createGameState(basicExitLevel);
    state.streak.count = 24;
    state.streak.meter = 24;

    const result = resolveTileTap(state, 'solo-right');

    expect(result).toMatchObject({ score: { points: 50, label: '+50', bold: false, multiplier: 1 } });
    expect(state.score).toBe(50);
  });

  it('increases the score multiplier in 25-clear visible streak tiers', () => {
    const state = createGameState(basicExitLevel);
    state.streak.count = 50;
    state.streak.meter = 0;

    const result = resolveTileTap(state, 'solo-right');

    expect(result).toMatchObject({ score: { points: 200, label: '4x +200', bold: true, multiplier: 4 } });
    expect(state.score).toBe(200);
  });

  it('keeps a failed shove line in place and costs one heart', () => {
    const state = createGameState(shoveFailLevel);
    const result = resolveTileTap(state, 'push-right');

    expect(result.kind).toBe('shove-heartbreak');
    expect(result).toMatchObject({
      tileIds: ['push-right', 'shove-right-a', 'shove-right-b'],
      hitTileId: 'blocker-left',
    });
    expect(state.hearts).toBe(2);
    expect(state.streak.count).toBe(0);
    expect(state.tiles.map((tile) => [tile.id, tile.status, tile.row, tile.column])).toEqual([
      ['push-right', 'active', 1, 0],
      ['shove-right-a', 'active', 1, 1],
      ['shove-right-b', 'active', 1, 2],
      ['blocker-left', 'active', 1, 3],
    ]);
  });

  it('keeps power-up meter progress after heartbreak while resetting the visible streak count', () => {
    const state = createGameState(basicCollisionLevel);
    state.streak.count = 8;
    state.streak.meter = 18;

    resolveTileTap(state, 'blocked-right');

    expect(state.streak.count).toBe(0);
    expect(state.streak.meter).toBe(18);
  });

  it('fails a shove line when an active blocker appears after an empty gap', () => {
    const state = createGameState(shoveGapFailLevel);
    const result = resolveTileTap(state, 'push-right');

    expect(result.kind).toBe('shove-heartbreak');
    expect(result).toMatchObject({
      tileIds: ['push-right', 'shove-right-a', 'shove-right-b'],
      hitTileId: 'gap-blocker-left',
    });
    expect(state.hearts).toBe(2);
    expect(state.streak.count).toBe(0);
    expect(state.tiles.map((tile) => [tile.id, tile.status, tile.row, tile.column])).toEqual([
      ['push-right', 'active', 1, 0],
      ['shove-right-a', 'active', 1, 1],
      ['shove-right-b', 'active', 1, 2],
      ['gap-blocker-left', 'active', 1, 4],
    ]);
  });

  it('awards a bold 5ER score label for shove clears of five or more tiles', () => {
    const state = createGameState(fiveTileShoveLevel);
    const result = resolveTileTap(state, 'five-push');

    expect(result.kind).toBe('shove-clear');
    expect(result).toMatchObject({ tileIds: ['five-push', 'five-a', 'five-b', 'five-c', 'five-d'] });
    expect(result).toMatchObject({ score: { points: 350, label: '5ER! +350', bold: true } });
    expect(state.score).toBe(350);
  });

  it('lets a shove line push through clear-exit blocker tiles for combo scoring', () => {
    const state = createGameState(shoveThroughBonusLevel);
    const result = resolveTileTap(state, 'combo-push');

    expect(result.kind).toBe('shove-clear');
    expect(result).toMatchObject({
      tileIds: ['combo-push', 'combo-shove', 'combo-blocker-a', 'combo-blocker-b'],
      bonusTileIds: ['combo-blocker-a', 'combo-blocker-b'],
    });
    expect(result).toMatchObject({ score: { points: 350, label: 'COMBO x2 +350', bold: true } });
    expect(state.score).toBe(350);
    expect(state.tiles.map((tile) => [tile.id, tile.status])).toEqual([
      ['combo-push', 'exiting'],
      ['combo-shove', 'exiting'],
      ['combo-blocker-a', 'exiting'],
      ['combo-blocker-b', 'exiting'],
    ]);
  });

  it('stacks normal shove-size bonuses with shove-through blocker bonuses', () => {
    const state = createGameState(largeShoveThroughBonusLevel);
    const result = resolveTileTap(state, 'big-combo-push');

    expect(result.kind).toBe('shove-clear');
    expect(result).toMatchObject({
      tileIds: ['big-combo-push', 'big-combo-shove-a', 'big-combo-shove-b', 'big-combo-blocker'],
      bonusTileIds: ['big-combo-blocker'],
    });
    expect(result).toMatchObject({ score: { points: 300, label: 'COMBO x1 +300', bold: true } });
    expect(state.score).toBe(300);
  });
});

describe('charged tile rewards', () => {
  it('charges an eligible tile when the streak meter reaches the threshold', () => {
    const level: LevelDefinition = {
      id: 'charge-threshold',
      title: 'Charge Threshold',
      rows: 3,
      columns: 5,
      hearts: 3,
      tiles: [
        { id: 'clear-first', row: 1, column: 1, direction: 'right' },
        { id: 'charge-target', row: 2, column: 2, direction: 'up' },
      ],
    };
    const state = createGameState(level);
    state.streak.threshold = 1;

    resolveTileTap(state, 'clear-first');

    const target = state.tiles.find((tile) => tile.id === 'charge-target');
    expect(target?.charged).toBe(true);
    expect(target?.pendingPowerUp).toBe('heart');
    expect(state.streak.meter).toBe(0);
  });

  it('cycles charged tile rewards through Heart, Hint, and Chain Attack', () => {
    const level: LevelDefinition = {
      id: 'reward-cycle',
      title: 'Reward Cycle',
      rows: 2,
      columns: 6,
      hearts: 3,
      tiles: [
        { id: 'clear-1', row: 0, column: 0, direction: 'up' },
        { id: 'clear-2', row: 0, column: 1, direction: 'up' },
        { id: 'clear-3', row: 0, column: 2, direction: 'up' },
        { id: 'clear-4', row: 0, column: 3, direction: 'up' },
      ],
    };
    const state = createGameState(level);
    state.streak.threshold = 1;

    resolveTileTap(state, 'clear-1');
    const firstChargedTile = state.tiles.find((tile) => tile.charged);
    expect(firstChargedTile?.pendingPowerUp).toBe('heart');

    resolveTileTap(state, firstChargedTile!.id);
    expect(state.inventory.hints).toBe(1);
    const secondChargedTile = state.tiles.find((tile) => tile.status === 'active' && tile.charged);
    expect(secondChargedTile?.pendingPowerUp).toBe('hint');

    resolveTileTap(state, secondChargedTile!.id);
    expect(state.inventory.hints).toBe(2);
    const thirdChargedTile = state.tiles.find((tile) => tile.status === 'active' && tile.charged);
    expect(thirdChargedTile?.pendingPowerUp).toBe('chainAttack');
  });

  it('spreads charged tiles away from the first active tile in level order', () => {
    const level: LevelDefinition = {
      id: 'random-charge-target',
      title: 'Random Charge Target',
      rows: 2,
      columns: 8,
      hearts: 3,
      tiles: [
        { id: 'clear-first', row: 0, column: 0, direction: 'up' },
        { id: 'first-eligible', row: 0, column: 1, direction: 'up' },
        { id: 'second-eligible', row: 0, column: 2, direction: 'up' },
        { id: 'third-eligible', row: 0, column: 3, direction: 'up' },
      ],
    };
    const state = createGameState(level);
    state.streak.threshold = 1;

    resolveTileTap(state, 'clear-first');

    const chargedTile = state.tiles.find((tile) => tile.charged);
    expect(chargedTile?.id).not.toBe('first-eligible');
    expect(chargedTile?.status).toBe('active');
  });

  it('prefers a currently collectable charged tile over an unsafe collision tile', () => {
    const level: LevelDefinition = {
      id: 'collectible-charge-target',
      title: 'Collectible Charge Target',
      rows: 2,
      columns: 4,
      hearts: 3,
      tiles: [
        { id: 'clear-first', row: 0, column: 0, direction: 'up' },
        { id: 'safe-target', row: 0, column: 1, direction: 'up' },
        { id: 'unsafe-a', row: 1, column: 0, direction: 'right' },
        { id: 'unsafe-b', row: 1, column: 1, direction: 'left' },
      ],
    };
    const state = createGameState(level);
    state.streak.threshold = 1;

    resolveTileTap(state, 'clear-first');

    expect(state.tiles.find((tile) => tile.charged)?.id).toBe('safe-target');
  });

  it('does not charge power-up tiles on levels with power-ups disabled', () => {
    const level: LevelDefinition = {
      id: 'easy-no-powerups',
      title: 'Easy No Powerups',
      rows: 3,
      columns: 5,
      hearts: 3,
      powerUps: false,
      tiles: [
        { id: 'clear-first', row: 1, column: 1, direction: 'right' },
        { id: 'would-charge', row: 2, column: 2, direction: 'up' },
      ],
    };
    const state = createGameState(level);
    state.streak.threshold = 1;

    resolveTileTap(state, 'clear-first');

    const target = state.tiles.find((tile) => tile.id === 'would-charge');
    expect(target?.charged).toBeUndefined();
    expect(state.streak.count).toBe(1);
    expect(state.streak.meter).toBe(0);
  });

  it('converts a charged Heart reward into a Hint charge when hearts are full', () => {
    const state = createGameState(chargedHeartLevel);

    const result = resolveTileTap(state, 'heart-tile');

    expect(state.hearts).toBe(3);
    expect(state.inventory.hints).toBe(1);
    expect(state.inventory.chainAttacks).toBe(0);
    expect(result).toMatchObject({
      rewards: [{ tileId: 'heart-tile', powerUp: 'heart', grantedPowerUp: 'hint' }],
    });
  });

  it('restores a heart without adding a Hint charge when hearts are below max', () => {
    const state = createGameState(chargedHeartLevel);
    state.hearts = 2;

    const result = resolveTileTap(state, 'heart-tile');

    expect(state.hearts).toBe(3);
    expect(state.inventory.hints).toBe(0);
    expect(state.inventory.chainAttacks).toBe(0);
    expect(result).toMatchObject({
      rewards: [{ tileId: 'heart-tile', powerUp: 'heart', grantedPowerUp: 'heart' }],
    });
  });

  it('converts a charged Heart reward into a Hint charge when hearts are infinite', () => {
    const state = createGameState({ ...chargedHeartLevel, hearts: 'infinite' });

    const result = resolveTileTap(state, 'heart-tile');

    expect(state.hearts).toBe('infinite');
    expect(state.inventory.hints).toBe(1);
    expect(state.inventory.chainAttacks).toBe(0);
    expect(result).toMatchObject({
      rewards: [{ tileId: 'heart-tile', powerUp: 'heart', grantedPowerUp: 'hint' }],
    });
  });

  it('collects charged rewards from every tile exiting through a Lucky clear', () => {
    const state = createGameState({
      ...luckyLevel,
      tiles: luckyLevel.tiles.map((tile) =>
        tile.id === 'lucky-up' ? { ...tile, charged: true, pendingPowerUp: 'hint' } : tile,
      ),
    });

    const result = resolveTileTap(state, 'lucky-right');

    expect(state.inventory.hints).toBe(1);
    expect(result).toMatchObject({
      rewards: [{ tileId: 'lucky-up', powerUp: 'hint', grantedPowerUp: 'hint' }],
    });
  });

  it('collects Chain Attack rewards as separate lightning charges', () => {
    const state = createGameState({
      ...shoveClearLevel,
      tiles: shoveClearLevel.tiles.map((tile) =>
        tile.id === 'shove-right-b' ? { ...tile, charged: true, pendingPowerUp: 'chainAttack' } : tile,
      ),
    });

    const result = resolveTileTap(state, 'push-right');

    expect(state.inventory.hints).toBe(0);
    expect(state.inventory.chainAttacks).toBe(1);
    expect(result).toMatchObject({
      rewards: [{ tileId: 'shove-right-b', powerUp: 'chainAttack', grantedPowerUp: 'chainAttack' }],
    });
  });

  it('does not collect a charged reward on a bad collision', () => {
    const state = createGameState({
      ...basicCollisionLevel,
      tiles: basicCollisionLevel.tiles.map((tile) =>
        tile.id === 'blocked-right' ? { ...tile, charged: true, pendingPowerUp: 'hint' } : tile,
      ),
    });

    resolveTileTap(state, 'blocked-right');

    expect(state.inventory.hints).toBe(0);
  });

  it('does not collect charged rewards on a shove heartbreak', () => {
    const state = createGameState({
      ...shoveFailLevel,
      tiles: shoveFailLevel.tiles.map((tile) =>
        tile.id === 'shove-right-a' ? { ...tile, charged: true, pendingPowerUp: 'chainAttack' } : tile,
      ),
    });

    resolveTileTap(state, 'push-right');

    expect(state.inventory.chainAttacks).toBe(0);
  });
});

describe('move previews', () => {
  it('does not mutate the original state', () => {
    const state = createGameState(shoveClearLevel);

    const result = previewTileTap(state, 'push-right');

    expect(result.kind).toBe('shove-clear');
    expect(state.lastEvent).toBeNull();
    expect(state.streak.count).toBe(0);
    expect(state.tiles.map((tile) => [tile.id, tile.status])).toEqual([
      ['push-right', 'active'],
      ['shove-right-a', 'active'],
      ['shove-right-b', 'active'],
    ]);
  });
});

describe('first playable board', () => {
  it('includes at least one move that can break a heart', () => {
    const state = createGameState(firstPlayableLevel);
    const moveKinds = state.tiles.map((tile) => previewTileTap(state, tile.id).kind);

    expect(moveKinds.some((kind) => kind === 'bad-collision' || kind === 'shove-heartbreak')).toBe(true);
  });
});

const chargedHeartLevel: LevelDefinition = {
  id: 'charged-heart',
  title: 'Charged Heart',
  rows: 3,
  columns: 5,
  hearts: 3,
  tiles: [{ id: 'heart-tile', row: 1, column: 1, direction: 'right', charged: true, pendingPowerUp: 'heart' }],
};

const sameDirectionCollisionLevel: LevelDefinition = {
  id: 'same-direction-collision',
  title: 'Same Direction Collision',
  rows: 4,
  columns: 5,
  hearts: 3,
  tiles: [
    { id: 'same-right-a', row: 2, column: 0, direction: 'right' },
    { id: 'same-right-b', row: 2, column: 2, direction: 'right' },
  ],
};

const fiveTileShoveLevel: LevelDefinition = {
  id: 'five-tile-shove',
  title: 'Five Tile Shove',
  rows: 3,
  columns: 7,
  hearts: 3,
  tiles: [
    { id: 'five-push', row: 1, column: 0, direction: 'right' },
    { id: 'five-a', row: 1, column: 1, direction: 'right' },
    { id: 'five-b', row: 1, column: 2, direction: 'right' },
    { id: 'five-c', row: 1, column: 3, direction: 'right' },
    { id: 'five-d', row: 1, column: 4, direction: 'right' },
  ],
};

const shoveThroughBonusLevel: LevelDefinition = {
  id: 'shove-through-bonus',
  title: 'Shove Through Bonus',
  rows: 6,
  columns: 7,
  hearts: 3,
  tiles: [
    { id: 'combo-push', row: 2, column: 0, direction: 'right' },
    { id: 'combo-shove', row: 2, column: 1, direction: 'right' },
    { id: 'combo-blocker-a', row: 2, column: 3, direction: 'up' },
    { id: 'combo-blocker-b', row: 2, column: 4, direction: 'down' },
  ],
};

const largeShoveThroughBonusLevel: LevelDefinition = {
  id: 'large-shove-through-bonus',
  title: 'Large Shove Through Bonus',
  rows: 6,
  columns: 7,
  hearts: 3,
  tiles: [
    { id: 'big-combo-push', row: 2, column: 0, direction: 'right' },
    { id: 'big-combo-shove-a', row: 2, column: 1, direction: 'right' },
    { id: 'big-combo-shove-b', row: 2, column: 2, direction: 'right' },
    { id: 'big-combo-blocker', row: 2, column: 4, direction: 'up' },
  ],
};
