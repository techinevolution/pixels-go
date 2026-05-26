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
    expect(pathFor('chainAttack', '/assets/audio/')).toBe('/assets/audio/sfx/powerup-chain-attack.mp3');
    expect(pathFor('hint', '/assets/audio/')).toBe('/assets/audio/sfx/powerup-hint.mp3');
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
