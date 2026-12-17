import { describe, it, expect } from 'vitest';
import charsRaw from '../app/data/chars.json';
import groupsRaw from '../app/data/groups.json';
import typesRaw from '../app/data/types.json';
import guidanceRaw from '../app/data/drills/guidanceData.json';
import textbuilderRaw from '../app/data/drills/textbuilderData.json';
import hiraganaVocabRaw from '../app/data/vocab/hiragana.json';
import katakanaVocabRaw from '../app/data/vocab/katakana.json';
import { SECTIONS_CONFIG } from '../app/data/levels/index';
import { WORD_ROMAJI_MAP } from '../app/utils/drills/underGuidanceGenerator';

interface CharEntry {
  char: string;
  category: 'hiragana' | 'katakana';
  romaji: string;
  consonant: string;
  vowel: string;
  confusable_with: string[];
  group: string;
}

interface GroupEntry {
  id: string;
  category: 'hiragana' | 'katakana';
  display_name: string;
  subtitle_kanji: string;
  char_member: string[];
  type: string;
}

interface TypeEntry {
  id: string;
  category: 'hiragana' | 'katakana';
  group_member: string[];
}

const chars = charsRaw as CharEntry[];
const groups = groupsRaw as GroupEntry[];
const types = typesRaw as TypeEntry[];

describe('Curriculum & Dataset Integrity', () => {
  it('contains complete Hiragana (104) and Katakana (119) character definitions without duplicates', () => {
    const byCategory = {
      hiragana: new Map<string, CharEntry>(),
      katakana: new Map<string, CharEntry>(),
    };

    for (const c of chars) {
      expect(c.romaji.trim().length).toBeGreaterThan(0);
      expect(byCategory[c.category].has(c.char)).toBe(false);
      byCategory[c.category].set(c.char, c);
    }

    expect(byCategory.hiragana.size).toBe(104);
    expect(byCategory.katakana.size).toBe(119);
  });

  it('has only valid same-category Kana in confusable_with (no Latin romaji or self-references)', () => {
    const validSet = {
      hiragana: new Set(chars.filter(c => c.category === 'hiragana').map(c => c.char)),
      katakana: new Set(chars.filter(c => c.category === 'katakana').map(c => c.char)),
    };

    for (const c of chars) {
      for (const cw of c.confusable_with) {
        expect(cw).not.toBe(c.char);
        expect(cw).not.toMatch(/[A-Za-z]/);
        expect(validSet[c.category].has(cw)).toBe(true);
      }
    }
  });

  it('resolves every group in types.json and SECTIONS_CONFIG against groups.json and chars.json for both categories', () => {
    const charSet = {
      hiragana: new Set(chars.filter(c => c.category === 'hiragana').map(c => c.char)),
      katakana: new Set(chars.filter(c => c.category === 'katakana').map(c => c.char)),
    };
    const groupMap = {
      hiragana: new Map(groups.filter(g => g.category === 'hiragana').map(g => [g.id, g])),
      katakana: new Map(groups.filter(g => g.category === 'katakana').map(g => [g.id, g])),
    };

    for (const g of groups) {
      for (const m of g.char_member) {
        expect(charSet[g.category].has(m)).toBe(true);
      }
    }

    for (const t of types) {
      for (const gid of t.group_member) {
        expect(groupMap[t.category].has(gid)).toBe(true);
      }
    }

    const categories: Array<'hiragana' | 'katakana'> = ['hiragana', 'katakana'];
    for (const category of categories) {
      const sectionIds = [
        ...types.filter(t => t.category === category).map(t => t.id),
        'daishiken',
      ];
      for (const secId of sectionIds) {
        const secDef = SECTIONS_CONFIG[secId];
        expect(secDef).toBeDefined();
        for (const grp of secDef.groups) {
          if (grp.groupId) {
            expect(groupMap[category].has(grp.groupId)).toBe(true);
          }
          if (grp.includeGroups) {
            for (const inc of grp.includeGroups) {
              expect(groupMap[category].has(inc)).toBe(true);
            }
          }
        }
      }
    }
  });

  it('keeps unlock thresholds (requiredStars & requiredPetals) mathematically reachable', () => {
    const categories: Array<'hiragana' | 'katakana'> = ['hiragana', 'katakana'];
    for (const category of categories) {
      const sectionIds = types.filter(t => t.category === category).map(t => t.id);
      for (const secId of sectionIds) {
        const secDef = SECTIONS_CONFIG[secId];
        let maxStars = 0;
        let maxPetals = 0;
        for (const grp of secDef.groups) {
          if (grp.requiredStars !== undefined) {
            expect(grp.requiredStars).toBeLessThanOrEqual(maxStars);
          }
          if (grp.requiredPetals !== undefined) {
            expect(grp.requiredPetals).toBeLessThanOrEqual(maxPetals);
          }
          maxStars += grp.gameModes.length * 3;
          maxPetals += grp.gameModes.length * 5;
        }
      }
    }
  });

  it('validates guidanceData.json has no ASCII text in Japanese fields and maps all words to romaji', () => {
    for (const poolItems of Object.values(guidanceRaw.pools)) {
      for (const item of poolItems) {
        expect(item.kana).not.toMatch(/[A-Za-z]/);
        expect(item.katakana).not.toMatch(/[A-Za-z]/);
        expect(item.kanji).not.toMatch(/[A-Za-z]/);
        expect(item.meaning.trim().length).toBeGreaterThan(0);
        expect(WORD_ROMAJI_MAP[item.kana]).toBeDefined();
        expect(WORD_ROMAJI_MAP[item.katakana]).toBeDefined();
      }
    }
  });

  it('validates textbuilderData.json stories have matching Hiragana/Katakana tokens and valid Kana characters', () => {
    const hSet = new Set([...chars.filter(c => c.category === 'hiragana').map(c => c.char), 'っ', ' ', '。']);
    const kSet = new Set([...chars.filter(c => c.category === 'katakana').map(c => c.char), 'ッ', 'ー', ' ', '。']);

    expect(textbuilderRaw.stories.length).toBeGreaterThanOrEqual(6);

    for (const story of textbuilderRaw.stories) {
      expect(story.sentences).toHaveLength(8);
      for (const s of story.sentences) {
        const hTokens = s.hiragana.replace(/。$/, '').split(' ').filter(Boolean);
        const kTokens = s.katakana.replace(/。$/, '').split(' ').filter(Boolean);
        expect(hTokens.length).toBe(kTokens.length);
        expect(s.hiragana).not.toMatch(/[A-Za-z]/);
        expect(s.katakana).not.toMatch(/[A-Za-z]/);

        for (const [text, allowed] of [[s.hiragana, hSet], [s.katakana, kSet]] as const) {
          let i = 0;
          while (i < text.length) {
            if (i + 1 < text.length && allowed.has(text.slice(i, i + 2))) {
              i += 2;
              continue;
            }
            expect(allowed.has(text[i])).toBe(true);
            i += 1;
          }
        }
      }
    }
  });

  it('validates all Wordbuilder vocab items map completely to known Kana characters', () => {
    const hSet = new Set([...chars.filter(c => c.category === 'hiragana').map(c => c.char), 'っ']);
    const kSet = new Set([...chars.filter(c => c.category === 'katakana').map(c => c.char), 'ッ', 'ー']);

    for (const item of hiraganaVocabRaw) {
      const full = item.hiragana.join('');
      let i = 0;
      while (i < full.length) {
        if (i + 1 < full.length && hSet.has(full.slice(i, i + 2))) {
          i += 2;
          continue;
        }
        expect(hSet.has(full[i])).toBe(true);
        i += 1;
      }
    }

    for (const item of katakanaVocabRaw) {
      for (const ch of item.katakana) {
        expect(kSet.has(ch)).toBe(true);
      }
    }
  });
});
