import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioManager, pathFor } from './audio';

describe('audio manager', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('maps badCollision to the expected MP3 path', () => {
    expect(pathFor('badCollision', '/assets/audio/')).toBe('/assets/audio/sfx/bad-collision-clack.mp3');
  });

  it('uses the documented MP3 names from the design spec', () => {
    expect(pathFor('tileClear', '/assets/audio/')).toBe('/assets/audio/sfx/tile-clear-clink-01.mp3');
    expect(pathFor('tileClear', '/assets/audio/', 1)).toBe('/assets/audio/sfx/tile-clear-clink-02.mp3');
    expect(pathFor('tileClear', '/assets/audio/', 2)).toBe('/assets/audio/sfx/tile-clear-clink-03.mp3');
    expect(pathFor('tileClear', '/assets/audio/', 3)).toBe('/assets/audio/sfx/tile-clear-clink-01.mp3');
    expect(pathFor('chainAttack', '/assets/audio/')).toBe('/assets/audio/sfx/powerup-chain-attack.mp3');
    expect(pathFor('hint', '/assets/audio/')).toBe('/assets/audio/sfx/powerup-hint.mp3');
    expect(pathFor('chargedTileAppear', '/assets/audio/')).toBe('/assets/audio/sfx/charged-tile-appear.mp3');
    expect(pathFor('powerupHeart', '/assets/audio/')).toBe('/assets/audio/sfx/powerup-heart.mp3');
    expect(pathFor('streakFill', '/assets/audio/')).toBe('/assets/audio/sfx/streak-fill.mp3');
    expect(pathFor('streakComplete', '/assets/audio/')).toBe('/assets/audio/sfx/streak-complete.mp3');
    expect(pathFor('uiTap', '/assets/audio/')).toBe('/assets/audio/sfx/ui-tap.mp3');
    expect(pathFor('menuMusic', '/assets/audio/')).toBe('/assets/audio/music/menu-loop.mp3');
    expect(pathFor('gameMusic', '/assets/audio/')).toBe('/assets/audio/music/game-loop.mp3');
    expect(pathFor('chainAttackMusic', '/assets/audio/')).toBe('/assets/audio/music/chain-attack-loop.mp3');
  });

  it('cycles sound variants across repeated plays', async () => {
    const sources: string[] = [];

    class MockAudio {
      preload = '';

      constructor(public src: string) {
        sources.push(src);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }
    }

    vi.stubGlobal('Audio', MockAudio);

    const manager = createAudioManager({ basePath: '/assets/audio/' });

    await manager.play('tileClear');
    await manager.play('tileClear');
    await manager.play('tileClear');

    expect(sources).toEqual([
      '/assets/audio/sfx/tile-clear-clink-01.mp3',
      '/assets/audio/sfx/tile-clear-clink-02.mp3',
      '/assets/audio/sfx/tile-clear-clink-03.mp3',
    ]);
  });

  it('starts and stops a looping music track without requiring the file to exist', async () => {
    const paused: string[] = [];
    const audios: Array<{ src: string; loop: boolean }> = [];

    class MockAudio {
      preload = '';
      loop = false;

      constructor(public src: string) {
        audios.push(this);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {
        paused.push(this.src);
      }
    }

    vi.stubGlobal('Audio', MockAudio);

    const manager = createAudioManager({ basePath: '/assets/audio/' });

    await expect(manager.startLoop('gameMusic')).resolves.toBe(true);
    expect(audios[0]).toMatchObject({ src: '/assets/audio/music/game-loop.mp3', loop: true });

    manager.stopLoop();

    expect(paused).toEqual(['/assets/audio/music/game-loop.mp3']);
  });

  it('does not throw when an MP3 asset is missing', async () => {
    class MissingAudio {
      src = '';
      preload = '';

      play(): Promise<void> {
        return Promise.reject(new Error('missing asset'));
      }
    }

    vi.stubGlobal('Audio', MissingAudio);

    const manager = createAudioManager({ basePath: '/assets/audio/' });

    await expect(manager.play('tileClear')).resolves.toBe(false);
  });
});
