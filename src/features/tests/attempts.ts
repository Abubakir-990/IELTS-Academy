import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api";
import { assertQuota } from "@/lib/quota";
import { planAtLeast } from "@/config/plans";
import { XP } from "@/config/gamification";
import { scoreQuestions, type ScorableQuestion } from "@/lib/scoring/answers";
import { defaultTableFor, isValidConversionTable, overallBand, rawToBand, roundToHalfBand } from "@/lib/scoring/band";
import { loadTestStructure, type TestRow } from "@/features/tests/loader";
import { advance, canWriteSkill, initialProgress, rollForwardExpired, skillTimings } from "@/features/tests/timing";
import { recordActivity } from "@/services/gamification";
import { evaluateSubmissionSafely } from "@/features/writing/evaluate";
import { countWords } from "@/lib/utils/format";
import type { Viewer } from "@/lib/auth/session";
import type { AttemptProgress, SectionDTO, Skill } from "@/types/domain";

export interface AttemptRow {
  id: string;
  user_id: string;
  test_id: string;
  mode: "exam" | "practice";
  status: "in_progress" | "submitted" | "expired" | "abandoned";
  progress: AttemptProgress;
  started_at: string;
  expires_at: string | null;
  submitted_at: string | null;
  raw_scores: Record<string, { raw: number; total: number }>;
  band_scores: Record<string, number>;
  overall_band: number | null;
  time_spent_seconds: number;
}

export async function startAttempt(viewer: Viewer, testId: string, mode: "exam" | "practice"): Promise<string> {
  const admin = createAdminClient();
  const { data: test } = await admin.from("mock_tests").select("id, status, test_type, min_plan").eq("id", testId).maybeSingle();
  if (!test || (test.status !== "published" && !viewer.isAdmin)) throw new ApiError(404, "Test not found.");
  if (test.test_type === "speaking") throw new ApiError(400, "Speaking tests run in the speaking module.");
  if (!planAtLeast(viewer.plan, test.min_plan) && !viewer.isAdmin) {
    throw new ApiError(402, "This test is available on a higher plan.", "plan_required");
  }

  const { data: existing } = await admin
    .from("test_attempts")
    .select("id, mode")
    .eq("user_id", viewer.user.id)
    .eq("test_id", testId)
    .eq("status", "in_progress")
    .maybeSingle();
  if (existing) {
    const resumed = await getActiveAttempt(existing.id, viewer.user.id);
    if (resumed && resumed.attempt.status === "in_progress") return existing.id;
  }

  if (!viewer.isAdmin) await assertQuota(viewer.user.id, viewer.plan, test.test_type === "full" ? "mock" : "practice");

  const structure = await loadTestStructure(testId);
  if (!structure || structure.sections.length === 0) throw new ApiError(400, "This test has no content yet.");
  const { order, minutes } = skillTimings(structure.sections);
  if (order.length === 0) throw new ApiError(400, "This test has no timed sections.");
  const now = new Date();
  const totalMinutes = order.reduce((s, k) => s + (minutes[k] ?? 0), 0);
  const { data, error } = await admin
    .from("test_attempts")
    .insert({
      user_id: viewer.user.id,
      test_id: testId,
      mode,
      progress: initialProgress(order, now),
      started_at: now.toISOString(),
      expires_at: mode === "exam" ? new Date(now.getTime() + (totalMinutes + 2) * 60_000).toISOString() : null,
    })
    .select("id")
    .single();
  if (error || !data) throw new ApiError(500, "Could not start the test.");
  return data.id as string;
}

/**
 * Loads an attempt for its owner, rolling the exam clock forward if time ran
 * out while away. Auto-submits when every part has expired.
 */
export async function getActiveAttempt(attemptId: string, userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("test_attempts").select("*").eq("id", attemptId).maybeSingle();
  if (!data || data.user_id !== userId) return null;
  let attempt = data as AttemptRow;
  const structure = await loadTestStructure(attempt.test_id);
  if (!structure) return null;
  const timings = skillTimings(structure.sections);

  if (attempt.status === "in_progress" && attempt.mode === "exam") {
    const rolled = rollForwardExpired(attempt.progress, timings.minutes, new Date());
    if (rolled.finished) {
      await submitAttempt(attemptId, userId, { auto: true });
      const { data: fresh } = await admin.from("test_attempts").select("*").eq("id", attemptId).single();
      attempt = fresh as AttemptRow;
    } else if (rolled.changed) {
      await admin.from("test_attempts").update({ progress: rolled.progress }).eq("id", attemptId);
      attempt = { ...attempt, progress: rolled.progress };
    }
  }
  return { attempt, test: structure.test, sections: structure.sections, timings };
}

function questionSkillMap(sections: SectionDTO[]): Map<string, Skill> {
  const map = new Map<string, Skill>();
  for (const s of sections) for (const g of s.groups) for (const q of g.questions) map.set(q.id, s.skill);
  return map;
}

export async function saveAnswers(
  attemptId: string,
  userId: string,
  items: { questionId: string; answer: string | null; flagged: boolean }[],
) {
  const ctx = await getActiveAttempt(attemptId, userId);
  if (!ctx) throw new ApiError(404, "Attempt not found.");
  if (ctx.attempt.status !== "in_progress") throw new ApiError(409, "This test has already been submitted.", "submitted");
  const skills = questionSkillMap(ctx.sections);
  const now = new Date();
  const rows = [];
  for (const item of items) {
    const skill = skills.get(item.questionId);
    if (!skill) throw new ApiError(400, "Unknown question.");
    const allowed = canWriteSkill({ progress: ctx.attempt.progress, skill, minutes: ctx.timings.minutes, mode: ctx.attempt.mode, now });
    if (!allowed.ok) throw new ApiError(409, allowed.reason, "locked");
    rows.push({
      attempt_id: attemptId,
      question_id: item.questionId,
      user_id: userId,
      answer: item.answer?.trim().slice(0, 300) || null,
      is_flagged: item.flagged,
      updated_at: now.toISOString(),
    });
  }
  if (rows.length === 0) return;
  const { error } = await createAdminClient().from("user_answers").upsert(rows, { onConflict: "attempt_id,question_id" });
  if (error) throw new ApiError(500, "Could not save answers.");
}

export async function saveWritingResponse(attemptId: string, userId: string, sectionId: string, content: string) {
  const ctx = await getActiveAttempt(attemptId, userId);
  if (!ctx) throw new ApiError(404, "Attempt not found.");
  if (ctx.attempt.status !== "in_progress") throw new ApiError(409, "This test has already been submitted.", "submitted");
  const section = ctx.sections.find((s) => s.id === sectionId);
  if (!section || section.skill !== "writing" || !section.writingPrompt) throw new ApiError(400, "Unknown writing task.");
  const allowed = canWriteSkill({ progress: ctx.attempt.progress, skill: "writing", minutes: ctx.timings.minutes, mode: ctx.attempt.mode, now: new Date() });
  if (!allowed.ok) throw new ApiError(409, allowed.reason, "locked");
  const admin = createAdminClient();
  const text = content.slice(0, 20000);
  const { data: existing } = await admin
    .from("writing_submissions")
    .select("id")
    .eq("attempt_id", attemptId)
    .eq("prompt_id", section.writingPrompt.id)
    .maybeSingle();
  const payload = { content: text, word_count: countWords(text) };
  if (existing) await admin.from("writing_submissions").update(payload).eq("id", existing.id);
  else await admin.from("writing_submissions").insert({ ...payload, user_id: userId, prompt_id: section.writingPrompt.id, attempt_id: attemptId });
}

export async function advanceAttempt(attemptId: string, userId: string, fromSkill: Skill) {
  const ctx = await getActiveAttempt(attemptId, userId);
  if (!ctx) throw new ApiError(404, "Attempt not found.");
  if (ctx.attempt.status !== "in_progress") return { submitted: true };
  if (ctx.attempt.progress.current !== fromSkill) return { submitted: false }; // already advanced (idempotent)
  const next = advance(ctx.attempt.progress, new Date());
  if (!next.current) {
    await submitAttempt(attemptId, userId);
    return { submitted: true };
  }
  await createAdminClient().from("test_attempts").update({ progress: next }).eq("id", attemptId);
  return { submitted: false };
}

function conversionTableFor(test: TestRow, skill: "listening" | "reading", userTrack: "academic" | "general") {
  if (isValidConversionTable(test.conversion_table)) return test.conversion_table;
  if (test.conversion_table && typeof test.conversion_table === "object") {
    const perSkill = (test.conversion_table as Record<string, unknown>)[skill];
    if (isValidConversionTable(perSkill)) return perSkill;
  }
  const track = test.exam_track === "both" ? userTrack : test.exam_track;
  return defaultTableFor(skill, track);
}

/** Scores objective sections server-side and finalises the attempt. Idempotent. */
export async function submitAttempt(attemptId: string, userId: string, opts: { auto?: boolean } = {}) {
  const admin = createAdminClient();
  const { data: row } = await admin.from("test_attempts").select("*").eq("id", attemptId).maybeSingle();
  if (!row || row.user_id !== userId) throw new ApiError(404, "Attempt not found.");
  const attempt = row as AttemptRow;
  if (attempt.status !== "in_progress") return;

  // Claim the submission atomically so concurrent submits score once.
  const now = new Date();
  const { data: claimed } = await admin
    .from("test_attempts")
    .update({ status: "submitted", submitted_at: now.toISOString() })
    .eq("id", attemptId)
    .eq("status", "in_progress")
    .select("id");
  if (!claimed?.length) return;

  const structure = await loadTestStructure(attempt.test_id);
  if (!structure) return;
  const { data: profile } = await admin.from("profiles").select("exam_track").eq("id", userId).single();
  const userTrack = (profile?.exam_track ?? "academic") as "academic" | "general";

  const questions = structure.sections.flatMap((s) => s.groups.flatMap((g) => g.questions.map((q) => ({ q, g, s }))));
  const ids = questions.map((x) => x.q.id);
  const [{ data: keys }, { data: answers }] = await Promise.all([
    ids.length ? admin.from("question_answers").select("question_id, answers").in("question_id", ids) : Promise.resolve({ data: [] }),
    admin.from("user_answers").select("question_id, answer").eq("attempt_id", attemptId),
  ]);
  const keyMap = new Map(((keys ?? []) as { question_id: string; answers: string[] }[]).map((k) => [k.question_id, k.answers]));
  const answerMap = new Map(((answers ?? []) as { question_id: string; answer: string | null }[]).map((a) => [a.question_id, a.answer]));

  const rawScores: Record<string, { raw: number; total: number }> = {};
  const bandScores: Record<string, number> = { ...(attempt.band_scores ?? {}) };
  const correctness: { question_id: string; is_correct: boolean }[] = [];
  const timings = skillTimings(structure.sections);
  let progress = attempt.progress;
  while (progress.current) progress = advance(progress, now);

  for (const skill of ["listening", "reading"] as const) {
    const items = questions.filter((x) => x.s.skill === skill);
    if (items.length === 0) continue;
    const scorable: ScorableQuestion[] = items.map(({ q, g }) => ({ id: q.id, groupId: g.id, groupType: g.type, answers: keyMap.get(q.id) ?? [] }));
    const { results, raw, total } = scoreQuestions(scorable, answerMap);
    for (const r of results) correctness.push({ question_id: r.questionId, is_correct: r.correct });
    rawScores[skill] = { raw, total };
    bandScores[skill] = rawToBand(raw, total, conversionTableFor(structure.test, skill, userTrack));
  }

  // Persist correctness for every question (including unanswered ones).
  if (correctness.length) {
    await admin.from("user_answers").upsert(
      correctness.map((c) => ({
        attempt_id: attemptId,
        question_id: c.question_id,
        user_id: userId,
        answer: answerMap.get(c.question_id) ?? null,
        is_correct: c.is_correct,
      })),
      { onConflict: "attempt_id,question_id" },
    );
  }

  const objectiveBands = Object.values(bandScores);
  const isFull = structure.test.test_type === "full";
  const overall = !isFull && objectiveBands.length ? overallBand(objectiveBands) : null;
  const elapsed = Math.round((now.getTime() - new Date(attempt.started_at).getTime()) / 1000);
  await admin
    .from("test_attempts")
    .update({
      progress,
      raw_scores: rawScores,
      band_scores: bandScores,
      overall_band: overall,
      time_spent_seconds: Math.min(elapsed, 6 * 3600),
    })
    .eq("id", attemptId);
  if (opts.auto) console.info(`[attempts] ${attemptId} auto-submitted after time expired`);

  for (const skill of Object.keys(rawScores) as ("listening" | "reading")[]) {
    const { raw, total } = rawScores[skill]!;
    const started = attempt.progress.started[skill];
    const closed = progress.closed[skill];
    const minutes = started && closed ? Math.round((new Date(closed).getTime() - new Date(started).getTime()) / 60_000) : timings.minutes[skill] ?? 0;
    await recordActivity({
      userId,
      skill,
      sourceType: "test_attempt",
      sourceId: attemptId,
      band: bandScores[skill],
      accuracy: total ? (raw / total) * 100 : 0,
      minutes: Math.min(minutes, timings.minutes[skill] ?? 60),
      xp: XP.testSectionBase + Math.round((total ? raw / total : 0) * XP.testAccuracyBonusMax),
    });
  }

  // Writing tasks inside the test: submit and evaluate in the background.
  const { data: subs } = await admin.from("writing_submissions").select("id, content").eq("attempt_id", attemptId);
  if (subs?.length) {
    await admin
      .from("writing_submissions")
      .update({ status: "submitted", submitted_at: now.toISOString() })
      .eq("attempt_id", attemptId)
      .eq("status", "draft");
    after(async () => {
      for (const s of subs) await evaluateSubmissionSafely(s.id as string, { quotaExempt: true });
    });
  }
  if (isFull) after(() => recomputeAttemptOverall(attemptId));
}

/** IELTS Writing: Task 2 counts twice as much as Task 1. */
export function combineWritingBands(task1: number | null, task2: number | null): number | null {
  if (task1 === null && task2 === null) return null;
  if (task1 === null) return task2;
  if (task2 === null) return task1;
  return roundToHalfBand((task1 + 2 * task2) / 3);
}

/** Recalculate a full mock's overall band once writing/speaking results exist. */
export async function recomputeAttemptOverall(attemptId: string) {
  const admin = createAdminClient();
  const { data: attempt } = await admin.from("test_attempts").select("id, user_id, band_scores, status, test_id").eq("id", attemptId).maybeSingle();
  if (!attempt || attempt.status !== "submitted") return;
  const bands: Record<string, number> = { ...(attempt.band_scores as Record<string, number>) };

  const { data: subs } = await admin
    .from("writing_submissions")
    .select("id, writing_prompts(task_number), writing_evaluations(overall_band)")
    .eq("attempt_id", attemptId);
  let t1: number | null = null;
  let t2: number | null = null;
  for (const s of subs ?? []) {
    const prompt = Array.isArray(s.writing_prompts) ? s.writing_prompts[0] : s.writing_prompts;
    const ev = Array.isArray(s.writing_evaluations) ? s.writing_evaluations[0] : s.writing_evaluations;
    if (!ev) continue;
    if ((prompt as { task_number: number } | null)?.task_number === 1) t1 = Number((ev as { overall_band: number }).overall_band);
    else t2 = Number((ev as { overall_band: number }).overall_band);
  }
  const writing = combineWritingBands(t1, t2);
  if (writing !== null) bands.writing = writing;

  const { data: speaking } = await admin
    .from("speaking_sessions")
    .select("speaking_evaluations(overall_band)")
    .eq("attempt_id", attemptId)
    .eq("status", "evaluated")
    .limit(1)
    .maybeSingle();
  const spEval = speaking ? (Array.isArray(speaking.speaking_evaluations) ? speaking.speaking_evaluations[0] : speaking.speaking_evaluations) : null;
  if (spEval) bands.speaking = Number((spEval as { overall_band: number }).overall_band);

  const complete = ["listening", "reading", "writing", "speaking"].every((k) => typeof bands[k] === "number");
  const overall = complete ? overallBand([bands.listening, bands.reading, bands.writing, bands.speaking]) : null;
  await admin.from("test_attempts").update({ band_scores: bands, overall_band: overall }).eq("id", attemptId);
  if (overall !== null) {
    await recordActivity({ userId: attempt.user_id, skill: "overall", sourceType: "test_attempt", sourceId: attemptId, band: overall, minutes: 0, xp: XP.fullMock });
  }
}
