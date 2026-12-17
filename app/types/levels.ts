export type DrillType =
  | 'true-false'
  | 'true-false-multi'
  | 'sequence'
  | 'sequence-2'
  | 'find-fill'
  | 'find-fill-mugen'
  | 'check-truth'
  | 'fill-trace'
  | 'flip-it'
  | 'quick-glance'
  | 'the-other-one'
  | 'wordbuilder'
  | 'under-guidance'
  | 'textbuilder';

export interface DrillOptions {
  isMulti?: boolean;
  level?: number;
  traceSpots?: number;
  pairsPerWave?: number;
  waveCount?: number;
  totalCards?: number;
  isEndless?: boolean;
  peekSeconds?: number;
  totalPairs?: number;
  columns?: number;
  matchCount?: number;
  barIntervalSeconds?: number;
  totalSlots?: number;
  maxLives?: number;
  sentenceCount?: number;
}

export interface StageConfig {
  id: string;
  displayName: string;
  instruction: string;
  timer: number;       // in seconds
  scoreGoal: number;
  filepath: string;
  drillType: DrillType;
  engineMode?: 'standard' | 'endless';
  rulesPreset?: 'standard' | 'endless';
  bonusTime?: {
    everyAnswers?: number;
    addSeconds: number;
    description?: string;
  };
  starThresholds?: [number, number, number];
  options?: DrillOptions;
}

export type GroupTier = 'regular' | 'shotesto' | 'shiken' | 'daishiken';

export interface GroupLevelDefinition {
  id: string;
  tier?: GroupTier;             // Explicit tier classification ('regular' | 'shotesto' | 'shiken' | 'daishiken')
  groupId?: string;             // References a single group id from groups.json (e.g. 'a-gyo')
  includeGroups?: string[];     // References multiple group ids (for review / Shotesto)
  includeSection?: string;      // References a whole section id from types.json (for Daishiken)
  includeSections?: string[];   // References multiple section ids from types.json (for cumulative Shiken exams)
  displayName?: string;         // Optional override; defaults to groups.json display_name
  subtitleKanji?: string;       // Optional override; defaults to groups.json subtitle_kanji
  requiredStars?: number;       // Cumulative stars in this section required to unlock
  requiredPetals?: number;      // Cumulative highest petals in this section required to unlock
  gameModes: StageConfig[];
}

export interface SectionLevelDefinition {
  id: string;
  displayName: string;
  subtitleKanji: string;
  groups: GroupLevelDefinition[];
}

export interface ResolvedChar {
  k: string;                    // Kana character (e.g. 'あ' or 'ア')
  r: string;                    // Romaji (e.g. 'a')
  category: 'hiragana' | 'katakana';
  consonant: string;
  vowel: string;
  confusableWith: string[];     // Confusable characters (for smart distractors)
  groupId: string;
}

export interface ResolvedGroupLevel {
  id: string;
  tier: GroupTier;
  displayName: string;
  subtitleKanji: string;
  chars: ResolvedChar[];        // Full character objects with metadata
  letters: string[];            // Convenient romaji array (e.g. ['a', 'i', 'u', 'e', 'o'])
  gameModes: StageConfig[];
  includeGroups?: string[];
  includeSections?: string[];
  requiredStars?: number;
  requiredPetals?: number;
}

export interface ResolvedSectionLevel {
  id: string;
  displayName: string;
  subtitleKanji: string;
  groups: ResolvedGroupLevel[];
}
