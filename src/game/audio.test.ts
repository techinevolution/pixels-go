import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioManager, pathFor } from './audio';

describe('audio manager', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses the current MP3 names from the local audio pack', () => {
    expect(pathFor('tileSlide', '/assets/audio/')).toBe('/assets/audio/sfx/tile-slide-01.mp3');
    expect(pathFor('tileSlide', '/assets/audio/', 1)).toBe('/assets/audio/sfx/tile-slide-02.mp3');
    expect(pathFor('tileSlide', '/assets/audio/', 2)).toBe('/assets/audio/sfx/tile-slide-01.mp3');
    expect(pathFor('heartBreak', '/assets/audio/')).toBe('/assets/audio/sfx/heart-break.mp3');
    expect(pathFor('shoveClear', '/assets/audio/')).toBe('/assets/audio/sfx/shove-slide.mp3');
    expect(pathFor('chainAttack', '/assets/audio/')).toBe('/assets/audio/sfx/powerup-collect.mp3');
    expect(pathFor('hint', '/assets/audio/')).toBe('/assets/audio/sfx/powerup-collect.mp3');
    expect(pathFor('chargedTileAppear', '/assets/audio/')).toBe('/assets/audio/sfx/charged-tile-appear.mp3');
    expect(pathFor('powerupHeart', '/assets/audio/')).toBe('/assets/audio/sfx/powerup-heart.mp3');
    expect(pathFor('streakFill', '/assets/audio/')).toBe('/assets/audio/sfx/streak-fill.mp3');
    expect(pathFor('streakComplete', '/assets/audio/')).toBe('/assets/audio/sfx/streak-complete.mp3');
    expect(pathFor('uiTap', '/assets/audio/')).toBe('/assets/audio/sfx/ui-tap.mp3');
    expect(pathFor('menuMusic', '/assets/audio/')).toBe('/assets/audio/music/menu-once.mp3');
    expect(pathFor('gameMusic', '/assets/audio/')).toBe('/assets/audio/music/game-loop-01.mp3');
    expect(pathFor('gameMusic', '/assets/audio/', 3)).toBe('/assets/audio/music/game-loop-04.mp3');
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

    await manager.play('tileSlide');
    await manager.play('tileSlide');
    await manager.play('tileSlide');

    expect(sources).toEqual([
      '/assets/audio/sfx/tile-slide-01.mp3',
      '/assets/audio/sfx/tile-slide-02.mp3',
      '/assets/audio/sfx/tile-slide-01.mp3',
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
    vi.spyOn(Math, 'random').mockReturnValue(0.75);

    const manager = createAudioManager({ basePath: '/assets/audio/' });

    await expect(manager.startLoop('gameMusic')).resolves.toBe(true);
    expect(audios[0]).toMatchObject({ src: '/assets/audio/music/game-loop-04.mp3', loop: true });

    manager.stopLoop();

    expect(paused).toEqual(['/assets/audio/music/game-loop-04.mp3']);
  });

  it('plays menu music once instead of looping it', async () => {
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

      pause(): void {}
    }

    vi.stubGlobal('Audio', MockAudio);

    const manager = createAudioManager({ basePath: '/assets/audio/' });

    await expect(manager.startLoop('menuMusic')).resolves.toBe(true);
    expect(audios[0]).toMatchObject({ src: '/assets/audio/music/menu-once.mp3', loop: false });
  });

  it('applies separate SFX and music volumes', async () => {
    const audios: Array<{ src: string; volume: number }> = [];

    class MockAudio {
      preload = '';
      loop = false;
      volume = 1;

      constructor(public src: string) {
        audios.push(this);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {}
    }

    vi.stubGlobal('Audio', MockAudio);
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const manager = createAudioManager({ basePath: '/assets/audio/', volumes: { sfx: 0.25, music: 0.5 } });

    await manager.play('uiTap');
    await manager.startLoop('gameMusic');
    manager.setVolumes({ sfx: 0.75, music: 0.25 });
    await manager.play('tileSlide');

    expect(audios[0]).toMatchObject({ src: '/assets/audio/sfx/ui-tap.mp3', volume: 0.25 });
    expect(audios[1]).toMatchObject({ src: '/assets/audio/music/game-loop-01.mp3', volume: 0.25 });
    expect(audios[2]).toMatchObject({ src: '/assets/audio/sfx/tile-slide-01.mp3', volume: 0.75 });
  });

  it('routes sounds through Web Audio gain nodes when media element volume is unreliable', async () => {
    const gains: Array<{ value: number }> = [];
    const connectedMedia: string[] = [];
    const audios: Array<{ src: string; volume: number }> = [];

    class MockAudio {
      preload = '';
      loop = false;
      volume = 1;

      constructor(public src: string) {
        audios.push(this);
      }

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {}
    }

    class MockAudioContext {
      destination = {};
      state = 'running';

      createGain() {
        const gain = { value: 1 };
        gains.push(gain);
        return {
          gain,
          connect: vi.fn(),
        };
      }

      createMediaElementSource(audio: MockAudio) {
        connectedMedia.push(audio.src);
        return {
          connect: vi.fn(),
        };
      }

      resume(): Promise<void> {
        return Promise.resolve();
      }
    }

    vi.stubGlobal('Audio', MockAudio);
    vi.stubGlobal('AudioContext', MockAudioContext);
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const manager = createAudioManager({ basePath: '/assets/audio/', volumes: { sfx: 0.25, music: 0.5 } });

    await manager.play('uiTap');
    await manager.startLoop('gameMusic');
    manager.setVolumes({ sfx: 0, music: 0.25 });
    await manager.play('tileSlide');

    expect(gains.map((gain) => gain.value)).toEqual([0, 0.25]);
    expect(audios.map((audio) => audio.volume)).toEqual([1, 1, 1]);
    expect(connectedMedia).toEqual([
      '/assets/audio/sfx/ui-tap.mp3',
      '/assets/audio/music/game-loop-01.mp3',
      '/assets/audio/sfx/tile-slide-01.mp3',
    ]);
  });

  it('restores Web Audio music gain after a fade-out before starting the next level loop', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-02T00:00:00Z'));
    const gains: Array<{ value: number }> = [];

    class MockAudio {
      preload = '';
      loop = false;
      volume = 1;
      currentTime = 0;

      constructor(public src: string) {}

      play(): Promise<void> {
        return Promise.resolve();
      }

      pause(): void {}
    }

    class MockAudioContext {
      destination = {};
      state = 'running';

      createGain() {
        const gain = { value: 1 };
        gains.push(gain);
        return {
          gain,
          connect: vi.fn(),
        };
      }

      createMediaElementSource() {
        return {
          connect: vi.fn(),
        };
      }
    }

    vi.stubGlobal('Audio', MockAudio);
    vi.stubGlobal('AudioContext', MockAudioContext);
    vi.spyOn(Math, 'random').mockReturnValue(0);

    try {
      const manager = createAudioManager({ basePath: '/assets/audio/', volumes: { music: 0.5 } });

      await manager.startLoop('gameMusic');
      manager.fadeOutLoop(100);
      vi.advanceTimersByTime(100);

      expect(gains[0]?.value).toBe(0);

      await manager.startLoop('gameMusic');

      expect(gains[0]?.value).toBe(0.5);
    } finally {
      vi.useRealTimers();
    }
  });

  it('disconnects Web Audio one-shot sound sources after they finish', async () => {
    const endedCallbacks: Array<() => void> = [];
    const disconnects: Array<string> = [];

    class MockAudio {
      preload = '';
      volume = 1;

      constructor(public src: string) {}

      play(): Promise<void> {
        return Promise.resolve();
      }

      addEventListener(event: string, callback: () => void): void {
        if (event === 'ended') endedCallbacks.push(callback);
      }
    }

    class MockAudioContext {
      destination = {};
      state = 'running';

      createGain() {
        return {
          gain: { value: 1 },
          connect: vi.fn(),
        };
      }

      createMediaElementSource(audio: MockAudio) {
        return {
          connect: vi.fn(),
          disconnect: () => disconnects.push(audio.src),
        };
      }
    }

    vi.stubGlobal('Audio', MockAudio);
    vi.stubGlobal('AudioContext', MockAudioContext);

    const manager = createAudioManager({ basePath: '/assets/audio/' });

    await manager.play('tileSlide');
    await manager.play('tileSlide');
    endedCallbacks.forEach((callback) => callback());

    expect(disconnects).toEqual(['/assets/audio/sfx/tile-slide-01.mp3', '/assets/audio/sfx/tile-slide-02.mp3']);
  });

  it('resumes the audio context and active loop after a mobile browser restores the page', async () => {
    const playedSources: string[] = [];
    let resumeCount = 0;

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

    class MockAudioContext {
      destination = {};
      state = 'suspended';

      createGain() {
        return {
          gain: { value: 1 },
          connect: vi.fn(),
        };
      }

      createMediaElementSource() {
        return {
          connect: vi.fn(),
          disconnect: vi.fn(),
        };
      }

      resume(): Promise<void> {
        resumeCount += 1;
        this.state = 'running';
        return Promise.resolve();
      }
    }

    vi.stubGlobal('Audio', MockAudio);
    vi.stubGlobal('AudioContext', MockAudioContext);
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const manager = createAudioManager({ basePath: '/assets/audio/', volumes: { music: 0.5 } });

    await manager.startLoop('gameMusic');
    await manager.resume();

    expect(resumeCount).toBeGreaterThanOrEqual(1);
    expect(playedSources).toEqual(['/assets/audio/music/game-loop-01.mp3', '/assets/audio/music/game-loop-01.mp3']);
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

    await expect(manager.play('tileSlide')).resolves.toBe(false);
  });
});
