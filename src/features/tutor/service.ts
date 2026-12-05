import "server-only";
import type { Content } from "@google/genai";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api";
import { assertQuota } from "@/lib/quota";
import { getSystemPrompt, streamText, untrusted } from "@/lib/ai/gemini";
import { DEFAULT_PROMPTS } from "@/lib/ai/prompts";
import { getSkillBands } from "@/features/analytics/bands";
import { daysUntil, formatBand } from "@/lib/utils/format";
import type { Viewer } from "@/lib/auth/session";

export type TutorLanguage = "en" | "uz" | "ru";
const LANGUAGE_NAME: Record<TutorLanguage, string> = { en: "English", uz: "Uzbek (Latin script)", ru: "Russian" };
const HISTORY_MESSAGES = 20;

/** Learner context from platform data only (no free text the learner typed). */
export async function learnerContext(viewer: Viewer): Promise<string> {
  const p = viewer.profile;
  const bands = await getSkillBands(viewer.user.id);
  const fmt = (v: number | null) => (v === null ? "unknown" : formatBand(v));
  const days = p.exam_date ? daysUntil(p.exam_date) : null;
  return [
    `Exam: IELTS ${p.exam_track === "academic" ? "Academic" : "General Training"}.`,
    `Target band: ${fmt(p.target_band)}. Self-reported level: ${p.english_level ?? "unknown"}.`,
    days !== null && days >= 0 ? `Exam in ${days} days.` : "Exam date not set.",
    `Current estimated bands — Listening ${fmt(bands.current.listening)}, Reading ${fmt(bands.current.reading)}, Writing ${fmt(bands.current.writing)}, Speaking ${fmt(bands.current.speaking)}, Overall ${fmt(bands.overall)}.`,
    p.weakest_skill ? `Learner's self-reported weakest skill: ${p.weakest_skill}.` : "",
    p.daily_study_minutes ? `Daily study time: ${p.daily_study_minutes} minutes.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

async function ownConversation(viewer: Viewer, id: string) {
  const { data } = await createAdminClient().from("tutor_conversations").select("id, user_id, language").eq("id", id).maybeSingle();
  if (!data || data.user_id !== viewer.user.id) throw new ApiError(404, "Conversation not found.");
  return data;
}

function titleFrom(message: string) {
  const t = message.replace(/\s+/g, " ").trim();
  return t.length > 60 ? `${t.slice(0, 57)}…` : t || "New conversation";
}

/**
 * Stores the learner's message, then streams Atlas's reply. The reply is
 * saved when the stream completes (or with whatever was produced if it is cut off).
 */
export async function streamTutorReply(viewer: Viewer, input: { conversationId?: string; message: string; language: TutorLanguage }) {
  await assertQuota(viewer.user.id, viewer.plan, "tutor");
  const admin = createAdminClient();
  let conversationId = input.conversationId;
  if (conversationId) {
    const conv = await ownConversation(viewer, conversationId);
    if (conv.language !== input.language) await admin.from("tutor_conversations").update({ language: input.language }).eq("id", conversationId);
  } else {
    const { data, error } = await admin.from("tutor_conversations").insert({ user_id: viewer.user.id, title: titleFrom(input.message), language: input.language }).select("id").single();
    if (error || !data) throw new ApiError(500, "Could not start a conversation.");
    conversationId = data.id as string;
  }

  const { data: history } = await admin
    .from("tutor_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(HISTORY_MESSAGES);
  const { error: insErr } = await admin.from("tutor_messages").insert({ conversation_id: conversationId, user_id: viewer.user.id, role: "user", content: input.message });
  if (insErr) throw new ApiError(500, "Could not save your message.");

  const contents: Content[] = [...(history ?? [])].reverse().map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.role === "assistant" ? m.content : untrusted("student_input", m.content) }],
  }));
  contents.push({ role: "user", parts: [{ text: untrusted("student_input", input.message) }] });

  const base = await getSystemPrompt("personal_tutor", DEFAULT_PROMPTS.personal_tutor);
  const system = `${base}\n\nLEARNER CONTEXT (from platform records): ${await learnerContext(viewer)}\nReply in ${LANGUAGE_NAME[input.language]}.`;
  const convId = conversationId;
  const stream = await streamText({
    feature: "personal_tutor",
    userId: viewer.user.id,
    system,
    contents,
    temperature: 0.6,
    maxOutputTokens: 2048,
    timeoutMs: 90_000,
    onComplete: async (full) => {
      const text = full.trim();
      if (!text) return;
      await admin.from("tutor_messages").insert({ conversation_id: convId, user_id: viewer.user.id, role: "assistant", content: text.slice(0, 20000) });
      await admin.from("tutor_conversations").update({ updated_at: new Date().toISOString() }).eq("id", convId);
    },
  });
  return { conversationId: convId, stream };
}
