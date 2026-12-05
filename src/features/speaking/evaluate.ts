import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/server-env";
import { evaluateSpeaking, type SpeakingRecordingInput } from "@/lib/ai/services/speaking";
import { evaluateAchievements, recordActivity } from "@/services/gamification";
import { notify } from "@/services/notifications";
import { PLANS, effectivePlan } from "@/config/plans";
import { XP } from "@/config/gamification";

/** Gemini accepts ~20 MB of inline data per request; base64 adds a third. */
const MAX_INLINE_AUDIO_BYTES = 12 * 1024 * 1024;

/**
 * Called once a session is completed: records XP/streak, then runs the AI
 * evaluation if available. Never throws; failures mark the session 'failed'.
 */
export async function finalizeSpeakingSession(sessionId: string): Promise<"evaluated" | "failed" | "unavailable" | "skipped"> {
  const admin = createAdminClient();
  const { data: session } = await admin.from("speaking_sessions").select("id, user_id, attempt_id, mode, status").eq("id", sessionId).maybeSingle();
  if (!session || !["completed", "failed"].includes(session.status)) return "skipped";
  const { data: recs } = await admin
    .from("speaking_recordings")
    .select("id, part, turn_index, question, transcript, transcription_status, duration_seconds, storage_path, mime_type, size_bytes")
    .eq("session_id", sessionId)
    .order("turn_index");
  const recordings = recs ?? [];
  const seconds = recordings.reduce((s, r) => s + Number(r.duration_seconds ?? 0), 0);

  await recordActivity({
    userId: session.user_id,
    skill: "speaking",
    sourceType: "speaking",
    sourceId: sessionId,
    minutes: Math.max(1, Math.round(seconds / 60) + recordings.length), // speaking time + listening to questions
    xp: XP.speakingSession,
  });

  if (!isAiConfigured() || recordings.length === 0) return "unavailable";
  const { data: claimed } = await admin.from("speaking_sessions").update({ status: "evaluating" }).eq("id", sessionId).in("status", ["completed", "failed"]).select("id");
  if (!claimed?.length) return "skipped";

  try {
    const { data: sub } = await admin.from("subscriptions").select("plan, status, current_period_end").eq("user_id", session.user_id).maybeSingle();
    const plan = effectivePlan(sub);

    // Attach audio (in order) while it fits; transcripts are always included.
    let budget = MAX_INLINE_AUDIO_BYTES;
    const inputs: SpeakingRecordingInput[] = [];
    for (const r of recordings) {
      const input: SpeakingRecordingInput = {
        part: r.part as 1 | 2 | 3,
        question: r.question,
        transcript: r.transcript ?? "",
        durationSeconds: r.duration_seconds === null ? null : Number(r.duration_seconds),
      };
      if (r.size_bytes <= budget) {
        const { data: blob } = await admin.storage.from("speaking-recordings").download(r.storage_path);
        if (blob) {
          input.audio = { base64: Buffer.from(await blob.arrayBuffer()).toString("base64"), mimeType: r.mime_type };
          budget -= r.size_bytes;
        }
      }
      inputs.push(input);
    }

    const singlePart = session.mode === "full" ? undefined : (Number(String(session.mode).slice(-1)) as 1 | 2 | 3);
    const result = await evaluateSpeaking({ userId: session.user_id, recordings: inputs, detailed: PLANS[plan].limits.detailedFeedback, singlePart });
    const { evaluation, bands, overall, audioAnalysed } = result;
    const limitations = [evaluation.limitations, audioAnalysed ? "" : "Audio could not be analysed, so pronunciation was judged from the transcript only."].filter(Boolean).join(" ");
    const { error } = await admin.from("speaking_evaluations").upsert(
      {
        session_id: sessionId,
        user_id: session.user_id,
        overall_band: overall,
        fluency_coherence: bands.fluency_coherence,
        lexical_resource: bands.lexical_resource,
        grammatical_range: bands.grammatical_range,
        pronunciation: bands.pronunciation,
        feedback: { ...evaluation, audio_analysed: audioAnalysed },
        limitations: limitations || null,
        model: null,
      },
      { onConflict: "session_id" },
    );
    if (error) throw new Error(error.message);
    await admin.from("speaking_sessions").update({ status: "evaluated" }).eq("id", sessionId);
    await admin.from("progress_records").update({ band: overall }).eq("user_id", session.user_id).eq("source_type", "speaking").eq("source_id", sessionId).eq("skill", "speaking");
    await evaluateAchievements(session.user_id);
    await notify(session.user_id, "evaluation_completed", `Speaking feedback ready: band ${overall.toFixed(1)}`, undefined, `/dashboard/speaking/session/${sessionId}`);
    if (session.attempt_id) {
      const { recomputeAttemptOverall } = await import("@/features/tests/attempts");
      await recomputeAttemptOverall(session.attempt_id);
    }
    return "evaluated";
  } catch (err) {
    console.error("[speaking] evaluation failed", err instanceof Error ? err.message : err);
    await admin.from("speaking_sessions").update({ status: "failed" }).eq("id", sessionId);
    return "failed";
  }
}
