/** XP rewards — granted only by server code. */
export const XP = {
  testSectionBase: 40,
  testAccuracyBonusMax: 40,
  fullMock: 150,
  writingSubmission: 60,
  speakingSession: 60,
  grammarQuizBase: 15,
  grammarPerfectBonus: 15,
  vocabularyReview: 2,
  diagnostic: 50,
  studyTask: 10,
} as const;

/** Cumulative XP at which a level starts (mirrors public.level_for_xp). */
export function xpForLevel(level: number): number {
  return 75 * level * (level - 1);
}

export function levelForXp(xp: number): number {
  return Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * xp) / 75)) / 2));
}

export function levelProgress(xp: number): { level: number; current: number; needed: number; pct: number } {
  const level = levelForXp(xp);
  const start = xpForLevel(level);
  const end = xpForLevel(level + 1);
  const current = xp - start;
  const needed = end - start;
  return { level, current, needed, pct: needed > 0 ? Math.round((current / needed) * 100) : 0 };
}

export const ACHIEVEMENT_CODES = [
  "diagnostic_done",
  "first_test",
  "first_essay",
  "first_speaking",
  "first_speaking_mock",
  "full_mock",
  "streak_3",
  "streak_7",
  "streak_30",
  "words_25",
  "words_100",
  "grammar_10",
  "band_7",
] as const;
export type AchievementCode = (typeof ACHIEVEMENT_CODES)[number];
