import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api";
import { assertQuota } from "@/lib/quota";
import { recordActivity } from "@/services/gamification";
import { explainWord } from "@/lib/ai/services/assistants";
import { XP } from "@/config/gamification";
import { review, type Grade } from "@/features/vocabulary/srs";
import type { Viewer } from "@/lib/auth/session";

export const VOCAB_XP_DAILY_CAP = 100;
const SESSION_MAX_MINUTES = 120;

async function assertWord(id: string) {
  const { data } = await createAdminClient().from("vocabulary").select("id, word, status").eq("id", id).maybeSingle();
  if (!data || data.status !== "published") throw new ApiError(404, "Word not found.");
  return data;
}

export async function reviewWord(viewer: Viewer, vocabularyId: string, grade: Grade) {
  await assertWord(vocabularyId);
  const admin = createAdminClient();
  const { data: cur } = await admin
    .from("user_vocabulary")
    .select("ease_factor, interval_days, repetitions, lapses, is_favorite")
    .eq("user_id", viewer.user.id)
    .eq("vocabulary_id", vocabularyId)
    .maybeSingle();
  const now = new Date();
  const next = review(
    { easeFactor: Number(cur?.ease_factor ?? 2.5), intervalDays: cur?.interval_days ?? 0, repetitions: cur?.repetitions ?? 0, lapses: cur?.lapses ?? 0 },
    grade,
    now,
  );
  const { error } = await admin.from("user_vocabulary").upsert(
    {
      user_id: viewer.user.id,
      vocabulary_id: vocabularyId,
      status: next.status,
      is_favorite: cur?.is_favorite ?? false,
      ease_factor: next.easeFactor,
      interval_days: next.intervalDays,
      repetitions: next.repetitions,
      lapses: next.lapses,
      due_at: next.dueAt.toISOString(),
      last_reviewed_at: now.toISOString(),
    },
    { onConflict: "user_id,vocabulary_id" },
  );
  if (error) throw new ApiError(500, "Could not save your review.");
  return { status: next.status, dueAt: next.dueAt.toISOString(), intervalDays: next.intervalDays };
}

export async function setFavorite(viewer: Viewer, vocabularyId: string, favorite: boolean) {
  await assertWord(vocabularyId);
  const admin = createAdminClient();
  const { data: cur } = await admin.from("user_vocabulary").select("vocabulary_id").eq("user_id", viewer.user.id).eq("vocabulary_id", vocabularyId).maybeSingle();
  if (cur) await admin.from("user_vocabulary").update({ is_favorite: favorite }).eq("user_id", viewer.user.id).eq("vocabulary_id", vocabularyId);
  else await admin.from("user_vocabulary").insert({ user_id: viewer.user.id, vocabulary_id: vocabularyId, is_favorite: favorite });
}

/**
 * Close a review session: XP comes from reviews the server actually recorded
 * since the session started (and since the last vocabulary activity), with a daily cap.
 */
export async function finishSession(viewer: Viewer, startedAt: Date) {
  const admin = createAdminClient();
  const now = Date.now();
  const earliest = new Date(Math.max(startedAt.getTime(), now - SESSION_MAX_MINUTES * 60_000));
  const dayAgo = new Date(now - 86_400_000).toISOString();
  const { data: recent } = await admin
    .from("progress_records")
    .select("recorded_at, xp_awarded")
    .eq("user_id", viewer.user.id)
    .eq("source_type", "vocabulary")
    .gte("recorded_at", dayAgo)
    .order("recorded_at", { ascending: false });
  const lastRecorded = recent?.[0]?.recorded_at ? new Date(recent[0].recorded_at as string) : null;
  const since = lastRecorded && lastRecorded > earliest ? lastRecorded : earliest;
  const { count } = await admin
    .from("user_vocabulary")
    .select("vocabulary_id", { count: "exact", head: true })
    .eq("user_id", viewer.user.id)
    .gt("last_reviewed_at", since.toISOString());
  const reviewed = count ?? 0;
  if (reviewed === 0) return { reviewed: 0, xp: 0 };
  const xpToday = (recent ?? []).reduce((s, r) => s + Number(r.xp_awarded ?? 0), 0);
  const xp = Math.max(0, Math.min(reviewed * XP.vocabularyReview, VOCAB_XP_DAILY_CAP - xpToday));
  const minutes = Math.max(1, Math.min(SESSION_MAX_MINUTES, Math.round((now - since.getTime()) / 60_000)));
  await recordActivity({ userId: viewer.user.id, skill: "vocabulary", sourceType: "vocabulary", minutes, xp });
  return { reviewed, xp };
}

export async function explain(viewer: Viewer, word: string, language: "en" | "uz" | "ru") {
  await assertQuota(viewer.user.id, viewer.plan, "vocab_ai");
  return explainWord({ userId: viewer.user.id, word, language, level: viewer.profile.english_level });
}
