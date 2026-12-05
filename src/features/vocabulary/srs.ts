/**
 * SM-2 style spaced repetition with four answer buttons (again / hard / good / easy).
 * Pure functions: the server applies them to the stored state; clients only send a grade.
 */

export type Grade = "again" | "hard" | "good" | "easy";
export type WordStatus = "new" | "learning" | "mastered" | "difficult";

export interface SrsState {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
}

export interface SrsResult extends SrsState {
  status: WordStatus;
  dueAt: Date;
}

export const INITIAL_SRS: SrsState = { easeFactor: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 };
export const MASTERED_INTERVAL_DAYS = 21;
const QUALITY: Record<Grade, number> = { again: 1, hard: 3, good: 4, easy: 5 };
const RELEARN_MINUTES = 10;
const MAX_INTERVAL_DAYS = 365;

const clampEase = (e: number) => Math.min(3.5, Math.max(1.3, Math.round(e * 100) / 100));

export function review(state: SrsState, grade: Grade, now = new Date()): SrsResult {
  const q = QUALITY[grade];
  let { easeFactor, intervalDays, repetitions, lapses } = state;
  easeFactor = clampEase(easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

  let dueAt: Date;
  if (q < 3) {
    repetitions = 0;
    intervalDays = 0;
    lapses += 1;
    dueAt = new Date(now.getTime() + RELEARN_MINUTES * 60_000);
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = grade === "easy" ? 3 : 1;
    else if (repetitions === 2) intervalDays = grade === "hard" ? 3 : grade === "easy" ? 8 : 6;
    else {
      const factor = grade === "hard" ? 1.2 : grade === "easy" ? easeFactor * 1.3 : easeFactor;
      intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * factor));
    }
    intervalDays = Math.min(MAX_INTERVAL_DAYS, intervalDays);
    dueAt = new Date(now.getTime() + intervalDays * 86_400_000);
  }

  let status: WordStatus = "learning";
  if (intervalDays >= MASTERED_INTERVAL_DAYS) status = "mastered";
  else if (lapses >= 3 && easeFactor < 2.0) status = "difficult";
  return { easeFactor, intervalDays, repetitions, lapses, status, dueAt };
}

/** Days until the next review for each grade: shown under the buttons. */
export function previewIntervals(state: SrsState, now = new Date()): Record<Grade, string> {
  const label = (g: Grade) => {
    const r = review(state, g, now);
    if (r.intervalDays === 0) return `${RELEARN_MINUTES}m`;
    if (r.intervalDays < 30) return `${r.intervalDays}d`;
    if (r.intervalDays < 365) return `${Math.round(r.intervalDays / 30)}mo`;
    return "1y";
  };
  return { again: label("again"), hard: label("hard"), good: label("good"), easy: label("easy") };
}
