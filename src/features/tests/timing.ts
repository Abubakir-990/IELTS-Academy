import type { AttemptProgress, Skill } from "@/types/domain";

export const GRACE_SECONDS = 45;

export function initialProgress(order: Skill[], now: Date): AttemptProgress {
  const first = order[0] ?? null;
  return { order, current: first, started: first ? { [first]: now.toISOString() } : {}, closed: {} };
}

export function skillDeadline(progress: AttemptProgress, skill: Skill, minutes: Partial<Record<Skill, number>>): Date | null {
  const started = progress.started[skill];
  const mins = minutes[skill];
  if (!started || !mins) return null;
  return new Date(new Date(started).getTime() + mins * 60_000);
}

/** Whether answers for `skill` may still be written. */
export function canWriteSkill(params: {
  progress: AttemptProgress;
  skill: Skill;
  minutes: Partial<Record<Skill, number>>;
  mode: "exam" | "practice";
  now: Date;
}): { ok: true } | { ok: false; reason: string } {
  const { progress, skill, minutes, mode, now } = params;
  if (progress.closed[skill]) return { ok: false, reason: "This part of the test is closed." };
  if (mode === "practice") return { ok: true };
  if (progress.current !== skill) return { ok: false, reason: "This part of the test is not open." };
  const deadline = skillDeadline(progress, skill, minutes);
  if (deadline && now.getTime() > deadline.getTime() + GRACE_SECONDS * 1000) return { ok: false, reason: "Time is up for this part." };
  return { ok: true };
}

/** Close the current skill and open the next one. Returns the new progress. */
export function advance(progress: AttemptProgress, now: Date): AttemptProgress {
  if (!progress.current) return progress;
  const idx = progress.order.indexOf(progress.current);
  const next = progress.order[idx + 1] ?? null;
  return {
    ...progress,
    closed: { ...progress.closed, [progress.current]: now.toISOString() },
    current: next,
    started: next ? { ...progress.started, [next]: now.toISOString() } : progress.started,
  };
}

/**
 * Exam mode: if the current skill's time ran out while the learner was away,
 * roll forward through every expired skill (the next skill's clock starts when
 * the previous one expired). Returns the progress and whether the attempt has
 * fully expired.
 */
export function rollForwardExpired(
  progress: AttemptProgress,
  minutes: Partial<Record<Skill, number>>,
  now: Date,
): { progress: AttemptProgress; changed: boolean; finished: boolean } {
  let p = progress;
  let changed = false;
  while (p.current) {
    const deadline = skillDeadline(p, p.current, minutes);
    if (!deadline || now.getTime() <= deadline.getTime() + GRACE_SECONDS * 1000) break;
    p = advance(p, deadline);
    changed = true;
  }
  return { progress: p, changed, finished: p.current === null };
}

/** Skills in exam order, with the time allowed for each (minutes). */
export const DEFAULT_SKILL_MINUTES: Record<Skill, number> = { listening: 30, reading: 60, writing: 60, speaking: 14 };
export const SKILL_ORDER: Skill[] = ["listening", "reading", "writing", "speaking"];

export function skillTimings(sections: { skill: Skill; durationMinutes: number | null }[]): { order: Skill[]; minutes: Partial<Record<Skill, number>> } {
  const minutes: Partial<Record<Skill, number>> = {};
  for (const s of sections) {
    if (s.skill === "speaking") continue; // speaking runs as its own session
    minutes[s.skill] = (minutes[s.skill] ?? 0) + (s.durationMinutes ?? 0);
  }
  const order = SKILL_ORDER.filter((s) => s in minutes);
  for (const s of order) if (!minutes[s]) minutes[s] = DEFAULT_SKILL_MINUTES[s];
  return { order, minutes };
}
