export type SoundId =
  | 'tileClear'
  | 'tileSlide'
  | 'badCollision'
  | 'heartBreak'
  | 'luckyReveal'
  | 'shoveClear'
  | 'powerupCollect'
  | 'chainAttack'
  | 'hint'
  | 'levelWin'
  | 'levelLose';

export interface AudioManager {
  play(id: SoundId): Promise<boolean>;
}

export interface AudioManagerOptions {
  basePath: string;
}

const soundPaths: Record<SoundId, string> = {
  tileClear: 'sfx/tile-clear-clink-01.mp3',
  tileSlide: 'sfx/tile-slide.mp3',
  badCollision: 'sfx/bad-collision-clack.mp3',
  heartBreak: 'sfx/heart-break.mp3',
  luckyReveal: 'sfx/lucky-reveal.mp3',
  shoveClear: 'sfx/shove-clear.mp3',
  powerupCollect: 'sfx/powerup-collect.mp3',
  chainAttack: 'sfx/powerup-chain-attack.mp3',
  hint: 'sfx/powerup-hint.mp3',
  levelWin: 'sfx/level-win.mp3',
  levelLose: 'sfx/level-lose.mp3',
};

export function pathFor(id: SoundId, basePath: string): string {
  return `${basePath.replace(/\/?$/, '/')}${soundPaths[id]}`;
}

export function createAudioManager(options: AudioManagerOptions): AudioManager {
  return {
    async play(id) {
      if (typeof Audio === 'undefined') return false;

      try {
        const audio = new Audio(pathFor(id, options.basePath));
        audio.preload = 'auto';

        const result = audio.play();
        if (!result) return true;

        await result;
        return true;
      } catch {
        return false;
      }
    },
  };
}
