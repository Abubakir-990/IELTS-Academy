import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api";
import { assertQuota } from "@/lib/quota";
import { countWords } from "@/lib/utils/format";
import { evaluateSubmissionSafely } from "@/features/writing/evaluate";
import { isAiConfigured } from "@/lib/server-env";
import type { Viewer } from "@/lib/auth/session";

export const MAX_CONTENT = 20_000;
const MAX_SNAPSHOTS = 30;

type Submission = {
  id: string;
  user_id: string;
  prompt_id: string;
  attempt_id: string | null;
  content: string;
  word_count: number;
  time_spent_seconds: number;
  status: "draft" | "submitted" | "evaluating" | "evaluated" | "failed";
};

async function ownSubmission(viewer: Viewer, id: string): Promise<Submission> {
  const { data } = await createAdminClient().from("writing_submissions").select("id, user_id, prompt_id, attempt_id, content, word_count, time_spent_seconds, status").eq("id", id).maybeSingle();
  if (!data || data.user_id !== viewer.user.id) throw new ApiError(404, "Submission not found.");
  return data as Submission;
}

/** Practice drafts only: mock-exam writing is saved through the attempt API. */
function assertEditableDraft(sub: Submission) {
  if (sub.attempt_id) throw new ApiError(409, "This response belongs to a mock exam.", "exam_response");
  if (sub.status !== "draft") throw new ApiError(409, "This response has already been submitted.", "submitted");
}

/** Resume the user's open draft for a prompt, or create one. */
export async function openDraft(viewer: Viewer, promptId: string): Promise<{ id: string; resumed: boolean }> {
  const admin = createAdminClient();
  const { data: prompt } = await admin.from("writing_prompts").select("id, status, exam_track").eq("id", promptId).maybeSingle();
  if (!prompt || (prompt.status !== "published" && !viewer.isAdmin)) throw new ApiError(404, "Writing task not found.");
  const { data: existing } = await admin
    .from("writing_submissions")
    .select("id")
    .eq("user_id", viewer.user.id)
    .eq("prompt_id", promptId)
    .is("attempt_id", null)
    .eq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing) return { id: existing.id, resumed: true };
  const { data, error } = await admin.from("writing_submissions").insert({ user_id: viewer.user.id, prompt_id: promptId }).select("id").single();
  if (error || !data) throw new ApiError(500, "Could not create a draft.");
  return { id: data.id, resumed: false };
}

export async function saveDraft(viewer: Viewer, id: string, input: { content: string; timeSpentSeconds: number; snapshot?: boolean }) {
  const sub = await ownSubmission(viewer, id);
  assertEditableDraft(sub);
  const admin = createAdminClient();
  const content = input.content.slice(0, MAX_CONTENT);
  const wordCount = countWords(content);
  // Time only moves forward and by a plausible amount per save.
  const time = Math.min(Math.max(sub.time_spent_seconds, input.timeSpentSeconds), sub.time_spent_seconds + 600);
  await admin.from("writing_submissions").update({ content, word_count: wordCount, time_spent_seconds: time }).eq("id", id);
  if (input.snapshot && wordCount > 0) {
    const { data: last } = await admin.from("writing_drafts").select("content").eq("submission_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (last?.content !== content) {
      await admin.from("writing_drafts").insert({ submission_id: id, user_id: viewer.user.id, content, word_count: wordCount });
      // Keep the history bounded.
      const { data: old } = await admin.from("writing_drafts").select("id").eq("submission_id", id).order("created_at", { ascending: false }).range(MAX_SNAPSHOTS, MAX_SNAPSHOTS + 50);
      if (old?.length) await admin.from("writing_drafts").delete().in("id", old.map((o) => o.id));
    }
  }
  return { wordCount, savedAt: new Date().toISOString() };
}

export async function submitDraft(viewer: Viewer, id: string, input: { content: string; timeSpentSeconds: number }) {
  const sub = await ownSubmission(viewer, id);
  assertEditableDraft(sub);
  const content = input.content.slice(0, MAX_CONTENT).trim();
  const wordCount = countWords(content);
  if (wordCount < 20) throw new ApiError(400, "Write at least 20 words before submitting for evaluation.", "too_short");
  if (!isAiConfigured()) throw new ApiError(503, "AI evaluation is not configured on this server yet. Your draft is saved.", "ai_unavailable");
  await assertQuota(viewer.user.id, viewer.plan, "writing");

  const admin = createAdminClient();
  const time = Math.min(Math.max(sub.time_spent_seconds, input.timeSpentSeconds), sub.time_spent_seconds + 600);
  const { data: updated } = await admin
    .from("writing_submissions")
    .update({ content, word_count: wordCount, time_spent_seconds: time, status: "submitted", submitted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "draft")
    .select("id");
  if (!updated?.length) throw new ApiError(409, "This response has already been submitted.", "submitted");
  await admin.from("writing_drafts").insert({ submission_id: id, user_id: viewer.user.id, content, word_count: wordCount });
  after(() => evaluateSubmissionSafely(id));
  return { status: "submitted" as const };
}

/** Re-run a failed evaluation. Does not count against the daily quota again. */
export async function retryEvaluation(viewer: Viewer, id: string) {
  const sub = await ownSubmission(viewer, id);
  if (sub.status !== "failed" && sub.status !== "submitted") throw new ApiError(409, "This response is not waiting for evaluation.");
  if (!isAiConfigured()) throw new ApiError(503, "AI evaluation is not configured on this server yet.", "ai_unavailable");
  after(() => evaluateSubmissionSafely(id));
  return { status: "submitted" as const };
}

export async function submissionStatus(viewer: Viewer, id: string) {
  const sub = await ownSubmission(viewer, id);
  return { status: sub.status };
}
