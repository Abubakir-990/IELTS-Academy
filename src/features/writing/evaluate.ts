import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { evaluateWriting } from "@/lib/ai/services/writing-evaluator";
import { AIUnavailableError } from "@/lib/ai/gemini";
import { isAiConfigured } from "@/lib/server-env";
import { mapWritingPrompt } from "@/features/tests/loader";
import { evaluateAchievements, recordActivity } from "@/services/gamification";
import { notify } from "@/services/notifications";
import { PLANS, effectivePlan } from "@/config/plans";
import { XP } from "@/config/gamification";

/**
 * Runs the AI evaluation for a submitted writing response and stores it.
 * Never throws: failures are recorded on the submission (status 'failed').
 */
export async function evaluateSubmissionSafely(submissionId: string, _opts: { quotaExempt?: boolean } = {}): Promise<"evaluated" | "failed" | "unavailable" | "skipped"> {
  const admin = createAdminClient();
  const { data: sub } = await admin.from("writing_submissions").select("*, writing_prompts(*)").eq("id", submissionId).maybeSingle();
  if (!sub) return "skipped";
  if (sub.status === "evaluated" || sub.status === "evaluating") return "skipped";

  // XP + streak for the writing practice itself (idempotent per submission).
  await recordActivity({
    userId: sub.user_id,
    skill: "writing",
    sourceType: "writing",
    sourceId: submissionId,
    minutes: Math.max(1, Math.round((sub.time_spent_seconds ?? 0) / 60)),
    xp: XP.writingSubmission,
  });

  if (!isAiConfigured()) return "unavailable";
  const { data: claimed } = await admin
    .from("writing_submissions")
    .update({ status: "evaluating" })
    .eq("id", submissionId)
    .in("status", ["submitted", "failed"])
    .select("id");
  if (!claimed?.length) return "skipped";

  const { data: sub2 } = await admin.from("subscriptions").select("plan, status, current_period_end").eq("user_id", sub.user_id).maybeSingle();
  const plan = effectivePlan(sub2);
  const prompt = mapWritingPrompt(Array.isArray(sub.writing_prompts) ? sub.writing_prompts[0] : sub.writing_prompts);

  try {
    const result = await evaluateWriting({
      userId: sub.user_id,
      task: { examTrack: prompt.examTrack, taskNumber: prompt.taskNumber, taskType: prompt.taskType, prompt: prompt.prompt, visual: prompt.visual, minWords: prompt.minWords },
      response: sub.content,
      wordCount: sub.word_count,
      detailed: PLANS[plan].limits.detailedFeedback,
    });
    const { evaluation, bands, overall } = result;
    const { error } = await admin.from("writing_evaluations").upsert(
      {
        submission_id: submissionId,
        user_id: sub.user_id,
        overall_band: overall,
        task_response: bands.task_response,
        coherence_cohesion: bands.coherence_cohesion,
        lexical_resource: bands.lexical_resource,
        grammatical_range: bands.grammatical_range,
        feedback: { ...evaluation, criteria: Object.fromEntries(Object.entries(evaluation.criteria).map(([k, v]) => [k, { ...v, band: bands[k as keyof typeof bands] }])) },
        improved_version: evaluation.improved_version,
        model: null,
      },
      { onConflict: "submission_id" },
    );
    if (error) throw new Error(error.message);
    await admin.from("writing_submissions").update({ status: "evaluated" }).eq("id", submissionId);
    // Attach the band to this submission's progress record (used by analytics).
    await admin
      .from("progress_records")
      .update({ band: overall })
      .eq("user_id", sub.user_id)
      .eq("source_type", "writing")
      .eq("source_id", submissionId)
      .eq("skill", "writing");
    await evaluateAchievements(sub.user_id);
    await notify(
      sub.user_id,
      "evaluation_completed",
      `Writing feedback ready: band ${overall.toFixed(1)}`,
      `Task ${prompt.taskNumber}: ${prompt.title}`,
      `/dashboard/writing/submissions/${submissionId}`,
    );
    if (sub.attempt_id) {
      const { recomputeAttemptOverall } = await import("@/features/tests/attempts");
      await recomputeAttemptOverall(sub.attempt_id);
    }
    return "evaluated";
  } catch (err) {
    console.error("[writing] evaluation failed", err instanceof Error ? err.message : err);
    await admin.from("writing_submissions").update({ status: "failed" }).eq("id", submissionId);
    if (err instanceof AIUnavailableError) return "unavailable";
    return "failed";
  }
}
