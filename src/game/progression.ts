import type { LevelDefinition } from './types';

export interface LevelProgress {
  completedLevelIds: string[];
}

export interface LevelSet {
  id: string;
  title: string;
  levels: Array<LevelDefinition & { index: number }>;
}

const progressStorageKey = 'pixelsGoProgress';

export function defaultProgress(): LevelProgress {
  return { completedLevelIds: [] };
}

export function loadProgress(levels: LevelDefinition[]): LevelProgress {
  if (typeof window === 'undefined') return defaultProgress();

  try {
    const rawProgress = window.localStorage.getItem(progressStorageKey);
    if (!rawProgress) return defaultProgress();

    const parsed = JSON.parse(rawProgress) as Partial<LevelProgress>;
    const validLevelIds = new Set(levels.map((level) => level.id));
    const completedLevelIds = Array.isArray(parsed.completedLevelIds)
      ? parsed.completedLevelIds.filter((id): id is string => typeof id === 'string' && validLevelIds.has(id))
      : [];

    return { completedLevelIds: [...new Set(completedLevelIds)] };
  } catch {
    window.localStorage.removeItem(progressStorageKey);
    return defaultProgress();
  }
}

export function saveProgress(progress: LevelProgress): void {
  if (typeof window === 'undefined') return;

  window.localStorage.setItem(progressStorageKey, JSON.stringify(progress));
}

export function completeLevel(progress: LevelProgress, levelId: string): LevelProgress {
  if (progress.completedLevelIds.includes(levelId)) return progress;

  return { completedLevelIds: [...progress.completedLevelIds, levelId] };
}

export function nextUnfinishedLevelIndex(levels: LevelDefinition[], progress: LevelProgress): number {
  if (levels.length === 0) return 0;

  const completed = new Set(progress.completedLevelIds);
  const nextIndex = levels.findIndex((level) => !completed.has(level.id));

  return nextIndex === -1 ? levels.length - 1 : nextIndex;
}

export function isLevelCompleted(level: LevelDefinition, progress: LevelProgress): boolean {
  return progress.completedLevelIds.includes(level.id);
}

export function isLevelUnlocked(levelIndex: number, levels: LevelDefinition[], progress: LevelProgress): boolean {
  return levelIndex <= nextUnfinishedLevelIndex(levels, progress);
}

export function levelSetsFor(levels: LevelDefinition[]): LevelSet[] {
  const sets: LevelSet[] = [];

  levels.forEach((level, index) => {
    const setId = level.setId ?? 'set-1';
    const setTitle = level.setTitle ?? 'Set 1';
    let set = sets.find((candidate) => candidate.id === setId);

    if (!set) {
      set = { id: setId, title: setTitle, levels: [] };
      sets.push(set);
    }

    set.levels.push({ ...level, index });
  });

  return sets;
}

export function setIndexForLevel(levels: LevelDefinition[], levelIndex: number): number {
  const sets = levelSetsFor(levels);
  const target = levels[levelIndex];
  if (!target) return 0;

  return Math.max(0, sets.findIndex((set) => set.id === (target.setId ?? 'set-1')));
}
