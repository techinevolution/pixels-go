import { describe, expect, it, vi } from 'vitest';
import { completeLevel, defaultProgress, loadProgress, progressStorageKey, saveProgress } from './progression';
import type { LevelDefinition } from './types';

describe('progress scoring', () => {
  it('starts with no completed levels and no best scores', () => {
    expect(defaultProgress()).toEqual({ completedLevelIds: [], bestScores: {} });
  });

  it('records the highest score for a completed level', () => {
    const firstClear = completeLevel(defaultProgress(), 'level-1', 250);
    const lowerReplay = completeLevel(firstClear, 'level-1', 150);
    const higherReplay = completeLevel(lowerReplay, 'level-1', 400);

    expect(firstClear).toEqual({ completedLevelIds: ['level-1'], bestScores: { 'level-1': 250 } });
    expect(lowerReplay.bestScores['level-1']).toBe(250);
    expect(higherReplay.bestScores['level-1']).toBe(400);
    expect(higherReplay.completedLevelIds).toEqual(['level-1']);
  });

  it('loads playtest progress saves and filters best scores to known levels', () => {
    vi.stubGlobal('window', {
      localStorage: localStorageFor({
        [progressStorageKey]: JSON.stringify({
          completedLevelIds: ['level-1', 'missing-level'],
          bestScores: { 'level-1': 120.8, 'missing-level': 999, 'level-2': -4, bad: 'nope' },
        }),
      }),
    });

    expect(loadProgress(testLevels)).toEqual({
      completedLevelIds: ['level-1'],
      bestScores: { 'level-1': 120 },
    });

    vi.unstubAllGlobals();
  });

  it('ignores previous release progress so the playtest starts fresh', () => {
    vi.stubGlobal('window', {
      localStorage: localStorageFor({
        pixelsGoProgress: JSON.stringify({
          completedLevelIds: ['level-1', 'level-2'],
          bestScores: { 'level-1': 500 },
        }),
      }),
    });

    expect(loadProgress(testLevels)).toEqual(defaultProgress());

    vi.unstubAllGlobals();
  });

  it('saves best scores with progress', () => {
    const storage = localStorageFor({});
    vi.stubGlobal('window', { localStorage: storage });

    saveProgress({ completedLevelIds: ['level-1'], bestScores: { 'level-1': 300 } });

    expect(JSON.parse(storage.getItem(progressStorageKey) ?? '{}')).toEqual({
      completedLevelIds: ['level-1'],
      bestScores: { 'level-1': 300 },
    });

    vi.unstubAllGlobals();
  });
});

const testLevels: LevelDefinition[] = [
  { id: 'level-1', title: 'Level 1', rows: 1, columns: 1, hearts: 3, tiles: [] },
  { id: 'level-2', title: 'Level 2', rows: 1, columns: 1, hearts: 3, tiles: [] },
];

function localStorageFor(initialValues: Record<string, string>): Storage {
  const values = new Map(Object.entries(initialValues));

  return {
    get length() {
      return values.size;
    },
    clear: vi.fn(() => values.clear()),
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    key: vi.fn((index: number) => [...values.keys()][index] ?? null),
    removeItem: vi.fn((key: string) => {
      values.delete(key);
    }),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
  };
}
