export type SoundId =
  | 'tileSlide'
  | 'heartBreak'
  | 'luckyReveal'
  | 'shoveClear'
  | 'powerupCollect'
  | 'powerupHeart'
  | 'chainAttack'
  | 'chargedTileAppear'
  | 'hint'
  | 'streakFill'
  | 'streakComplete'
  | 'uiTap'
  | 'levelWin'
  | 'levelLose';

export type MusicId = 'menuMusic' | 'gameMusic' | 'chainAttackMusic';
export type AudioId = SoundId | MusicId;

export interface AudioManager {
  play(id: SoundId): Promise<boolean>;
  startLoop(id: MusicId): Promise<boolean>;
  resume(): Promise<boolean>;
  stopLoop(): void;
  fadeOutLoop(durationMs?: number): void;
  setVolumes(volumes: AudioVolumes): void;
}

export interface AudioManagerOptions {
  basePath: string;
  volumes?: Partial<AudioVolumes>;
}

export interface AudioVolumes {
  sfx: number;
  music: number;
}

interface GainNodeLike {
  gain: { value: number };
  connect(destination: unknown): void;
}

interface AudioContextLike {
  destination: unknown;
  state?: string;
  createGain(): GainNodeLike;
  createMediaElementSource(audio: HTMLAudioElement): MediaElementSourceLike;
  resume?(): Promise<void>;
}

type AudioContextConstructorLike = new () => AudioContextLike;

interface MediaElementSourceLike {
  connect(destination: unknown): void;
  disconnect?(): void;
}

interface AudioRoute {
  routed: boolean;
  source: MediaElementSourceLike | null;
}

const soundPaths: Record<SoundId, string[]> = {
  tileSlide: ['sfx/tile-slide-01.mp3', 'sfx/tile-slide-02.mp3'],
  heartBreak: ['sfx/heart-break.mp3'],
  luckyReveal: ['sfx/lucky-reveal.mp3'],
  shoveClear: ['sfx/shove-slide.mp3'],
  powerupCollect: ['sfx/powerup-collect.mp3'],
  powerupHeart: ['sfx/powerup-heart.mp3'],
  chainAttack: ['sfx/powerup-collect.mp3'],
  chargedTileAppear: ['sfx/charged-tile-appear.mp3'],
  hint: ['sfx/powerup-collect.mp3'],
  streakFill: ['sfx/streak-fill.mp3'],
  streakComplete: ['sfx/streak-complete.mp3'],
  uiTap: ['sfx/ui-tap.mp3'],
  levelWin: ['sfx/level-win.mp3'],
  levelLose: ['sfx/level-lose.mp3'],
};

const musicPaths: Record<MusicId, string[]> = {
  menuMusic: ['music/menu-once.mp3'],
  gameMusic: ['music/game-loop-01.mp3', 'music/game-loop-02.mp3', 'music/game-loop-03.mp3', 'music/game-loop-04.mp3'],
  chainAttackMusic: ['music/chain-attack-loop.mp3'],
};

export function pathFor(id: AudioId, basePath: string, variantIndex = 0): string {
  if (isMusicId(id)) return musicPathFor(id, basePath, variantIndex);

  const paths = soundPaths[id];
  const boundedIndex = positiveModulo(Math.floor(variantIndex), paths.length);

  return `${basePath.replace(/\/?$/, '/')}${paths[boundedIndex]}`;
}

export function pathsFor(id: SoundId, basePath: string): string[] {
  return soundPaths[id].map((path) => `${basePath.replace(/\/?$/, '/')}${path}`);
}

export function musicPathFor(id: MusicId, basePath: string, variantIndex = 0): string {
  const paths = musicPaths[id];
  const boundedIndex = positiveModulo(Math.floor(variantIndex), paths.length);

  return `${basePath.replace(/\/?$/, '/')}${paths[boundedIndex]}`;
}

export function createAudioManager(options: AudioManagerOptions): AudioManager {
  const variantCursor = new Map<SoundId, number>();
  let activeLoop: HTMLAudioElement | null = null;
  let fadeTimer: ReturnType<typeof setInterval> | null = null;
  let volumes = normalizeVolumes(options.volumes ?? {});
  let audioContext: AudioContextLike | null = null;
  let sfxGain: GainNodeLike | null = null;
  let musicGain: GainNodeLike | null = null;
  let activeLoopSource: MediaElementSourceLike | null = null;

  const clearFadeTimer = () => {
    if (!fadeTimer) return;

    clearInterval(fadeTimer);
    fadeTimer = null;
  };

  const stopActiveLoop = () => {
    clearFadeTimer();
    if (!activeLoop) return;

    activeLoopSource?.disconnect?.();
    activeLoopSource = null;
    activeLoop.pause();
    activeLoop.currentTime = 0;
    activeLoop = null;
  };

  const getAudioContext = (): AudioContextLike | null => {
    if (audioContext) return audioContext;

    const contextConstructor = getAudioContextConstructor();
    if (!contextConstructor) return null;

    try {
      audioContext = new contextConstructor();
      return audioContext;
    } catch {
      audioContext = null;
      return null;
    }
  };

  const getGain = (kind: keyof AudioVolumes): GainNodeLike | null => {
    const context = getAudioContext();
    if (!context) return null;

    const gain = kind === 'sfx' ? sfxGain : musicGain;
    if (gain) return gain;

    const nextGain = context.createGain();
    nextGain.gain.value = volumes[kind];
    nextGain.connect(context.destination);
    if (kind === 'sfx') sfxGain = nextGain;
    else musicGain = nextGain;
    return nextGain;
  };

  const routeThroughGain = (audio: HTMLAudioElement, kind: keyof AudioVolumes): AudioRoute => {
    const context = getAudioContext();
    const gain = getGain(kind);
    if (!context || !gain) return { routed: false, source: null };

    try {
      gain.gain.value = volumes[kind];
      const source = context.createMediaElementSource(audio);
      source.connect(gain);
      if (context.state === 'suspended') void context.resume?.();
      return { routed: true, source };
    } catch {
      // Some browsers only allow one media source per element. Falling back to
      // the media element volume still keeps desktop browsers working.
      return { routed: false, source: null };
    }
  };

  const applyMediaVolume = (audio: HTMLAudioElement, volume: number) => {
    try {
      audio.volume = volume;
    } catch {
      // Mobile browsers may ignore media-element volume, which is why we also
      // route through Web Audio when available.
    }
  };

  const prepareAudio = (audio: HTMLAudioElement, kind: keyof AudioVolumes): AudioRoute => {
    const route = routeThroughGain(audio, kind);
    applyMediaVolume(audio, route.routed ? 1 : volumes[kind]);
    return route;
  };

  const cleanupRouteOnEnded = (audio: HTMLAudioElement, route: AudioRoute) => {
    if (!route.source || typeof audio.addEventListener !== 'function') return;

    audio.addEventListener(
      'ended',
      () => {
        route.source?.disconnect?.();
      },
      { once: true },
    );
  };

  return {
    async play(id) {
      if (typeof Audio === 'undefined') return false;

      try {
        const audio = new Audio(nextPathFor(id, options.basePath, variantCursor));
        audio.preload = 'auto';
        const route = prepareAudio(audio, 'sfx');
        cleanupRouteOnEnded(audio, route);

        const result = audio.play();
        if (!result) return true;

        await result;
        return true;
      } catch {
        return false;
      }
    },
    async startLoop(id) {
      if (typeof Audio === 'undefined') return false;

      try {
        stopActiveLoop();

        activeLoop = new Audio(randomMusicPathFor(id, options.basePath));
        activeLoop.preload = 'auto';
        activeLoop.loop = id !== 'menuMusic';
        const route = prepareAudio(activeLoop, 'music');
        activeLoopSource = route.source;

        const result = activeLoop.play();
        if (!result) return true;

        await result;
        return true;
      } catch {
        activeLoopSource?.disconnect?.();
        activeLoopSource = null;
        activeLoop = null;
        return false;
      }
    },
    async resume() {
      try {
        if (audioContext?.state === 'suspended') {
          await audioContext.resume?.();
        }

        if (!activeLoop) return true;

        if (musicGain) musicGain.gain.value = volumes.music;
        applyMediaVolume(activeLoop, musicGain ? 1 : volumes.music);

        const result = activeLoop.play();
        if (!result) return true;

        await result;
        return true;
      } catch {
        return false;
      }
    },
    stopLoop() {
      stopActiveLoop();
    },
    fadeOutLoop(durationMs = 500) {
      if (!activeLoop) return;
      if (durationMs <= 0) {
        stopActiveLoop();
        return;
      }

      clearFadeTimer();

      const loop = activeLoop;
      const startVolume = musicGain?.gain.value ?? loop.volume;
      const startedAt = Date.now();
      fadeTimer = setInterval(() => {
        if (loop !== activeLoop) {
          clearFadeTimer();
          return;
        }

        const progress = Math.min(1, (Date.now() - startedAt) / durationMs);
        loop.volume = startVolume * (1 - progress);
        if (musicGain) musicGain.gain.value = startVolume * (1 - progress);

        if (progress >= 1) stopActiveLoop();
      }, 50);
    },
    setVolumes(nextVolumes) {
      volumes = normalizeVolumes(nextVolumes);
      if (activeLoop) applyMediaVolume(activeLoop, musicGain ? 1 : volumes.music);
      if (sfxGain) sfxGain.gain.value = volumes.sfx;
      if (musicGain) musicGain.gain.value = volumes.music;
    },
  };
}

function getAudioContextConstructor(): AudioContextConstructorLike | null {
  const globalAudio = globalThis as typeof globalThis & {
    AudioContext?: AudioContextConstructorLike;
    webkitAudioContext?: AudioContextConstructorLike;
  };

  return globalAudio.AudioContext ?? globalAudio.webkitAudioContext ?? null;
}

function normalizeVolumes(volumes: Partial<AudioVolumes>): AudioVolumes {
  return {
    sfx: clampVolume(volumes.sfx ?? 1),
    music: clampVolume(volumes.music ?? 1),
  };
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, value));
}

function nextPathFor(id: SoundId, basePath: string, variantCursor: Map<SoundId, number>): string {
  const paths = soundPaths[id];
  const cursor = variantCursor.get(id) ?? 0;
  variantCursor.set(id, (cursor + 1) % paths.length);

  return pathFor(id, basePath, cursor);
}

function randomMusicPathFor(id: MusicId, basePath: string): string {
  const paths = musicPaths[id];
  return musicPathFor(id, basePath, Math.floor(Math.random() * paths.length));
}

function isMusicId(id: AudioId): id is MusicId {
  return id === 'menuMusic' || id === 'gameMusic' || id === 'chainAttackMusic';
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
