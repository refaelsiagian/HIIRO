import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockStorage = vi.hoisted(() => {
  const store = new Map<string, string>();
  const storageMock: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
  if (typeof window === 'undefined') {
    Object.defineProperty(globalThis, 'localStorage', {
      value: storageMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: storageMock },
      configurable: true,
      writable: true,
    });
  }
  return storageMock;
});

vi.mock('../lib/supabase/syncProgress', () => ({
  saveStageProgressToCloud: vi.fn(),
}));

import { useGameStore } from '../app/store/useGameStore';
import { SECTIONS_CONFIG } from '../app/data/levels/index';
import { resolveSection } from '../app/utils/levelResolver';
import { getCategoryTotalStages, summarizeStudentProgress, type UserProgressRow } from '../app/utils/curriculumStats';
import { generateWordbuilderGame, getNextRefillLetter } from '../app/utils/drills/wordbuilderGenerator';
import { generateTheOtherOneQuestion } from '../app/utils/drills/theOtherOneGenerator';
import { generateTextbuilderStory, generateRoundPills, mutateWordWithConfusable } from '../app/utils/drills/textbuilderGenerator';
import { generateUnderGuidanceQuestion } from '../app/utils/drills/underGuidanceGenerator';

describe('Game Store Progression & Mugen High Score Logic', () => {
  beforeEach(() => {
    mockStorage.clear();
    useGameStore.getState().resetProgress();
  });

  it('updates Mugen high score even when stars remain tied at 3', () => {
    const store = useGameStore.getState();

    store.completeStage('hiragana', 'daishiken', 'daishiken-mugen', 'check-truth-mugen', 3, 60);
    expect(useGameStore.getState().progress.hiragana.daishiken['daishiken-mugen']['check-truth-mugen']).toEqual({
      stars: 3,
      score: 60,
    });

    // Higher score with same 3 stars must overwrite
    store.completeStage('hiragana', 'daishiken', 'daishiken-mugen', 'check-truth-mugen', 3, 145);
    expect(useGameStore.getState().progress.hiragana.daishiken['daishiken-mugen']['check-truth-mugen']).toEqual({
      stars: 3,
      score: 145,
    });

    // Lower score with same 3 stars must NOT overwrite record
    store.completeStage('hiragana', 'daishiken', 'daishiken-mugen', 'check-truth-mugen', 3, 95);
    expect(useGameStore.getState().progress.hiragana.daishiken['daishiken-mugen']['check-truth-mugen']).toEqual({
      stars: 3,
      score: 145,
    });
  });

  it('tracks 3-star petal streaks (max 5), resets active streak on failure, and preserves highestPetals', () => {
    const store = useGameStore.getState();

    for (let i = 0; i < 6; i++) {
      store.completeStage('hiragana', 'gojuon', 'a-gyo', 'true-false-1', 3, 10);
    }
    expect(useGameStore.getState().petals.hiragana.gojuon['a-gyo']['true-false-1']).toBe(5);
    expect(useGameStore.getState().highestPetals.hiragana.gojuon['a-gyo']['true-false-1']).toBe(5);

    // Completing with < 3 stars resets active petals but preserves highestPetals
    store.completeStage('hiragana', 'gojuon', 'a-gyo', 'true-false-1', 2, 10);
    expect(useGameStore.getState().petals.hiragana.gojuon['a-gyo']['true-false-1']).toBe(0);
    expect(useGameStore.getState().highestPetals.hiragana.gojuon['a-gyo']['true-false-1']).toBe(5);

    // Failing stage also preserves highestPetals
    store.completeStage('hiragana', 'gojuon', 'a-gyo', 'true-false-1', 3, 10);
    expect(useGameStore.getState().petals.hiragana.gojuon['a-gyo']['true-false-1']).toBe(1);
    store.failStage('hiragana', 'gojuon', 'a-gyo', 'true-false-1');
    expect(useGameStore.getState().petals.hiragana.gojuon['a-gyo']['true-false-1']).toBe(0);
    expect(useGameStore.getState().highestPetals.hiragana.gojuon['a-gyo']['true-false-1']).toBe(5);
  });
});

describe('Curriculum Level Resolver', () => {
  it('resolves non-empty character lists for all sections across Hiragana (173 stages) and Katakana (196 stages)', () => {
    const hiraganaSections = ['gojuon', 'dakuon-handakuon', 'yoon', 'daishiken'];
    const katakanaSections = ['gojuon', 'dakuon-handakuon', 'yoon', 'gairaion', 'daishiken'];

    let hStages = 0;
    for (const sec of hiraganaSections) {
      const resolved = resolveSection(SECTIONS_CONFIG[sec], 'hiragana');
      for (const grp of resolved.groups) {
        expect(grp.chars.length).toBeGreaterThan(0);
        hStages += grp.gameModes.length;
      }
    }
    expect(hStages).toBe(173);

    let kStages = 0;
    for (const sec of katakanaSections) {
      const resolved = resolveSection(SECTIONS_CONFIG[sec], 'katakana');
      for (const grp of resolved.groups) {
        expect(grp.chars.length).toBeGreaterThan(0);
        kStages += grp.gameModes.length;
      }
    }
    expect(kStages).toBe(196);
  });

  it('computes category stage totals and student progress metrics accurately', () => {
    expect(getCategoryTotalStages('hiragana')).toBe(173);
    expect(getCategoryTotalStages('katakana')).toBe(196);

    const aGyoStages = SECTIONS_CONFIG.gojuon.groups.find(g => g.id === 'a-gyo')!.gameModes;
    const rows: UserProgressRow[] = [
      ...aGyoStages.map((stg, idx) => ({
        stage_key: `hiragana/gojuon/a-gyo/${stg.id}`,
        stars: idx === 0 ? 3 : 2,
        score: 20 + idx,
        petals: idx === 0 ? 1 : 0,
        highest_petals: idx === 0 ? 4 : 0,
        updated_at: '2026-12-15T10:00:00Z',
      })),
      {
        stage_key: 'katakana/daishiken/daishiken-mugen/check-truth-mugen',
        stars: 3,
        score: 185,
        petals: 2,
        highest_petals: 2,
        updated_at: '2026-12-16T08:00:00Z',
      },
    ];

    const summary = summarizeStudentProgress(rows);
    expect(summary.hiragana.completedStages).toBe(aGyoStages.length);
    expect(summary.hiragana.totalHighestPetals).toBe(4);
    expect(summary.katakana.mugenBestScore).toBe(185);
    expect(summary.mugenBestOverall).toBe(185);
    expect(summary.lastUpdatedAt).toBe('2026-12-16T08:00:00Z');
  });
});

describe('Drill Question Generators', () => {
  it('generates exact target letter counts and deadlock-free refills in Wordbuilder', () => {
    for (const category of ['hiragana', 'katakana'] as const) {
      const game = generateWordbuilderGame(category, 50);
      expect(game.totalLetters).toBe(50);
      expect(game.initialTiles.length).toBe(36);
      expect(game.reserveQueue.length).toBe(14);

      const firstWord = game.words[0];
      const refill = getNextRefillLetter(firstWord, [], game.reserveQueue);
      expect(refill).not.toBeNull();
      expect(refill!.updatedReserve.length).toBe(13);
    }
  });

  it('generates valid 5-slot questions in The Other One', () => {
    for (const category of ['hiragana', 'katakana'] as const) {
      for (let i = 0; i < 30; i++) {
        const q = generateTheOtherOneQuestion(category);
        expect(q).not.toBeNull();
        expect(q!.slots).toHaveLength(5);
        if (q!.type === 'odd-one') {
          expect(q!.slots.filter(s => s.isOdd)).toHaveLength(1);
        } else {
          expect(q!.slots.filter(s => s.isBlank)).toHaveLength(1);
          expect(q!.options).toHaveLength(4);
          expect(q!.options!.filter(o => o.isCorrect)).toHaveLength(1);
        }
      }
    }
  });

  it('generates valid Textbuilder pills without Latin leakage in mutated distractors', () => {
    for (const category of ['hiragana', 'katakana'] as const) {
      const story = generateTextbuilderStory(category);
      expect(story.sentences).toHaveLength(8);
      for (const s of story.sentences) {
        const pills = generateRoundPills(s, story.sentences);
        expect(pills.length).toBeGreaterThanOrEqual(s.tokens.length);
        for (const pill of pills) {
          expect(pill.text).not.toMatch(/[A-Za-z]/);
        }
      }
    }

    // Verify Yōon digraph and Katakana mutations stay pure Kana
    for (let i = 0; i < 20; i++) {
      const mutatedH = mutateWordWithConfusable('りょうり');
      if (mutatedH) expect(mutatedH).not.toMatch(/[A-Za-z]/);
      const mutatedK = mutateWordWithConfusable('カフェ');
      if (mutatedK) expect(mutatedK).not.toMatch(/[A-Za-z]/);
    }
  });

  it('generates Under Guidance questions with 4 reference sentences and valid target tokens', () => {
    for (const category of ['hiragana', 'katakana'] as const) {
      const q = generateUnderGuidanceQuestion(category);
      expect(q.references).toHaveLength(4);
      expect(q.targetTokens.length).toBeGreaterThanOrEqual(4);
      const bankTexts = q.bankTokens.map(b => b.text);
      for (const tok of q.targetTokens) {
        expect(bankTexts).toContain(tok);
      }
    }
  });
});
