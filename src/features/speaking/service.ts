import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api";
import { assertQuota } from "@/lib/quota";
import { isAiConfigured } from "@/lib/server-env";
import { nextExaminerQuestion, transcribeRecording } from "@/lib/ai/services/speaking";
import type { Viewer } from "@/lib/auth/session";
import {
  ALLOWED_AUDIO,
  ANSWER_LIMIT_SECONDS,
  EXT_FOR_MIME,
  MAX_RECORDING_BYTES,
  baseMime,
  decideNext,
  formatCueCard,
  nextBankQuestion,
  openingQuestion,
  partsFor,
  pendingQuestion,
  type CueCard,
  type PartNo,
  type SessionTurn,
  type SpeakingMode,
} from "@/features/speaking/flow";
import { finalizeSpeakingSession } from "@/features/speaking/evaluate";

interface Topic {
  id: string;
  part: PartNo;
  topic: string;
  questions: string[];
  cue_card: CueCard | null;
  related_topic_id: string | null;
}

export interface SessionRow {
  id: string;
  user_id: string;
  attempt_id: string | null;
  mode: SpeakingMode;
  status: "in_progress" | "completed" | "evaluating" | "evaluated" | "failed" | "abandoned";
  current_part: PartNo;
  part1_topic_id: string | null;
  part2_topic_id: string | null;
  turns: SessionTurn[];
  updated_at: string;
}

export interface SessionContext {
  session: SessionRow;
  part1: Topic | null;
  part2: Topic | null;
  part3: Topic | null;
}

const TOPIC_COLS = "id, part, topic, questions, cue_card, related_topic_id";

async function randomTopic(part: PartNo): Promise<Topic | null> {
  const { data } = await createAdminClient().from("speaking_topics").select(TOPIC_COLS).eq("part", part).eq("status", "published");
  if (!data?.length) return null;
  return data[Math.floor(Math.random() * data.length)] as Topic;
}

async function topicById(id: string | null): Promise<Topic | null> {
  if (!id) return null;
  const { data } = await createAdminClient().from("speaking_topics").select(TOPIC_COLS).eq("id", id).maybeSingle();
  return (data as Topic | null) ?? null;
}

export async function loadSession(sessionId: string, userId: string): Promise<SessionContext> {
  const { data } = await createAdminClient()
    .from("speaking_sessions")
    .select("id, user_id, attempt_id, mode, status, current_part, part1_topic_id, part2_topic_id, turns, updated_at")
    .eq("id", sessionId)
    .maybeSingle();
  if (!data || data.user_id !== userId) throw new ApiError(404, "Speaking session not found.");
  const session = data as SessionRow;
  const [part1, part2] = await Promise.all([topicById(session.part1_topic_id), topicById(session.part2_topic_id)]);
  const part3 = await topicById(part2?.related_topic_id ?? null);
  return { session, part1, part2, part3 };
}

function topicFor(ctx: Omit<SessionContext, "session">, part: PartNo): Topic | null {
  return part === 1 ? ctx.part1 : part === 2 ? ctx.part2 : ctx.part3;
}

/** The next examiner prompt: cue card, opening question, AI follow-up, or bank fallback. */
async function composeQuestion(userId: string, ctx: Omit<SessionContext, "session">, part: PartNo, turns: SessionTurn[]): Promise<string> {
  const topic = topicFor(ctx, part);
  if (!topic) throw new ApiError(500, "Speaking topic is missing. Please start a new session.");
  if (part === 2) {
    if (!topic.cue_card) throw new ApiError(500, "Cue card is missing.");
    return formatCueCard(topic.cue_card);
  }
  const startedPart = turns.some((t) => t.part === part && t.role === "examiner");
  if (!startedPart) return openingQuestion(part, topic.topic, topic.questions[0] ?? "Tell me about this topic.");
  const remaining = topic.questions.filter((q) => nextBankQuestion([q], turns) !== null);
  if (isAiConfigured()) {
    try {
      return await nextExaminerQuestion({
        userId,
        part,
        topic: topic.topic,
        part2Topic: part === 3 ? ctx.part2?.topic : undefined,
        turns: turns.map(({ part: p, role, text }) => ({ part: p, role, text })),
        suggested: remaining.length ? remaining : topic.questions,
      });
    } catch (err) {
      console.warn("[speaking] examiner AI failed, using question bank", err instanceof Error ? err.message : err);
    }
  }
  return nextBankQuestion(topic.questions, turns) ?? "Is there anything else you would like to add about that?";
}

export async function createSession(viewer: Viewer, input: { mode: SpeakingMode; attemptId?: string; topicId?: string }) {
  const admin = createAdminClient();
  let mode = input.mode;
  if (input.attemptId) {
    const { data: attempt } = await admin.from("test_attempts").select("id, user_id, status, mock_tests!inner(test_type)").eq("id", input.attemptId).maybeSingle();
    const testType = (Array.isArray(attempt?.mock_tests) ? attempt?.mock_tests[0] : attempt?.mock_tests) as { test_type: string } | undefined;
    if (!attempt || attempt.user_id !== viewer.user.id || testType?.test_type !== "full") throw new ApiError(404, "Mock exam not found.");
    if (attempt.status !== "submitted") throw new ApiError(409, "Finish the Listening, Reading and Writing sections first.");
    const { data: existing } = await admin.from("speaking_sessions").select("id, status").eq("attempt_id", input.attemptId).neq("status", "abandoned").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (existing?.status === "in_progress") return { id: existing.id as string, resumed: true };
    if (existing && existing.status !== "failed") throw new ApiError(409, "You've already completed the speaking test for this mock exam.");
    mode = "full";
  } else {
    await assertQuota(viewer.user.id, viewer.plan, "speaking");
  }

  // Choose topics.
  let part1: Topic | null = null;
  let part2: Topic | null = null;
  const chosen = await topicById(input.topicId ?? null);
  if (chosen && input.topicId && !input.attemptId) {
    if (chosen.part === 1) part1 = chosen;
    if (chosen.part === 2) part2 = chosen;
    if (chosen.part === 3) {
      const { data } = await admin.from("speaking_topics").select(TOPIC_COLS).eq("part", 2).eq("related_topic_id", chosen.id).limit(1).maybeSingle();
      part2 = (data as Topic | null) ?? null;
    }
  }
  const parts = partsFor(mode);
  if (parts.includes(1) && !part1) part1 = await randomTopic(1);
  if ((parts.includes(2) || parts.includes(3)) && !part2) part2 = await randomTopic(2);
  const part3 = await topicById(part2?.related_topic_id ?? null);
  if ((parts.includes(1) && !part1) || (parts.includes(2) && !part2) || (parts.includes(3) && !part3)) {
    throw new ApiError(503, "No speaking topics are available yet. Please try again later.");
  }

  const firstPart = parts[0]!;
  const ctx = { part1, part2, part3 };
  const firstQuestion = await composeQuestion(viewer.user.id, ctx, firstPart, []);
  const { data, error } = await admin
    .from("speaking_sessions")
    .insert({
      user_id: viewer.user.id,
      attempt_id: input.attemptId ?? null,
      mode,
      current_part: firstPart,
      part1_topic_id: part1?.id ?? null,
      part2_topic_id: part2?.id ?? null,
      turns: [{ part: firstPart, role: "examiner", text: firstQuestion }],
    })
    .select("id")
    .single();
  if (error || !data) throw new ApiError(500, "Could not start the speaking session.");
  return { id: data.id as string, resumed: false };
}

export function publicState(ctx: SessionContext) {
  const { session } = ctx;
  const pending = session.status === "in_progress" ? pendingQuestion(session.turns) : null;
  return {
    id: session.id,
    mode: session.mode,
    status: session.status,
    currentPart: session.current_part,
    turns: session.turns.map(({ part, role, text }) => ({ part, role, text })),
    pending: pending ? { index: pending.index, part: pending.turn.part, text: pending.turn.text, limitSeconds: ANSWER_LIMIT_SECONDS[pending.turn.part] } : null,
  };
}

export async function answerTurn(viewer: Viewer, sessionId: string, input: { turnIndex: number; durationSeconds: number; file: File }) {
  const ctx = await loadSession(sessionId, viewer.user.id);
  const { session } = ctx;
  if (session.status !== "in_progress") throw new ApiError(409, "This session has already finished.", "finished");
  const pending = pendingQuestion(session.turns);
  if (!pending || pending.index !== input.turnIndex) throw new ApiError(409, "This question was already answered. Reloading the session…", "out_of_sync");

  const mime = baseMime(input.file.type || "");
  if (!ALLOWED_AUDIO.has(mime)) throw new ApiError(415, "Unsupported audio format. Please use a recent version of Chrome, Edge, Firefox or Safari.");
  if (input.file.size <= 0) throw new ApiError(400, "The recording is empty. Check your microphone and try again.");
  if (input.file.size > MAX_RECORDING_BYTES) throw new ApiError(413, "The recording is too large.");
  const duration = Math.min(Math.max(0, input.durationSeconds), ANSWER_LIMIT_SECONDS[pending.turn.part] + 10);

  const admin = createAdminClient();
  const bytes = Buffer.from(await input.file.arrayBuffer());
  const path = `${viewer.user.id}/${sessionId}/${input.turnIndex}-${Date.now()}.${EXT_FOR_MIME[mime]}`;
  const { error: upErr } = await admin.storage.from("speaking-recordings").upload(path, bytes, { contentType: mime, upsert: false });
  if (upErr) throw new ApiError(500, "Could not save your recording. Please try again.");
  const { data: rec, error: recErr } = await admin
    .from("speaking_recordings")
    .insert({
      session_id: sessionId,
      user_id: viewer.user.id,
      part: pending.turn.part,
      turn_index: input.turnIndex,
      question: pending.turn.text,
      storage_path: path,
      mime_type: mime,
      size_bytes: input.file.size,
      duration_seconds: Math.round(duration * 10) / 10,
      transcription_status: isAiConfigured() ? "pending" : "unavailable",
    })
    .select("id")
    .single();
  if (recErr || !rec) throw new ApiError(500, "Could not save your recording. Please try again.");

  // Transcribe now so the examiner can follow up on what was said.
  let text = "(audio answer, transcription unavailable)";
  if (isAiConfigured()) {
    try {
      const t = await transcribeRecording({ userId: viewer.user.id, audioBase64: bytes.toString("base64"), mimeType: mime, question: pending.turn.text });
      text = t.audible && t.transcript.trim() ? t.transcript.trim() : "(no speech detected)";
      await admin.from("speaking_recordings").update({ transcript: t.audible ? t.transcript : "", transcription_status: "done" }).eq("id", rec.id);
    } catch (err) {
      console.warn("[speaking] transcription failed", err instanceof Error ? err.message : err);
      await admin.from("speaking_recordings").update({ transcription_status: "failed" }).eq("id", rec.id);
    }
  }

  const turns: SessionTurn[] = [...session.turns, { part: pending.turn.part, role: "candidate", text, recordingId: rec.id }];
  const decision = decideNext(session.mode, session.current_part, turns);
  let update: Record<string, unknown>;
  if (decision.done) {
    update = { turns, status: "completed", completed_at: new Date().toISOString() };
  } else {
    const question = await composeQuestion(viewer.user.id, ctx, decision.part, turns);
    update = { turns: [...turns, { part: decision.part, role: "examiner", text: question }], current_part: decision.part };
  }
  // Optimistic concurrency: only apply if nobody else advanced the session meanwhile.
  const { data: applied } = await admin.from("speaking_sessions").update(update).eq("id", sessionId).eq("updated_at", session.updated_at).select("id");
  if (!applied?.length) throw new ApiError(409, "This question was already answered. Reloading the session…", "out_of_sync");
  if (decision.done) after(() => finalizeSpeakingSession(sessionId));
  return publicState(await loadSession(sessionId, viewer.user.id));
}

export async function abandonSession(viewer: Viewer, sessionId: string) {
  const { session } = await loadSession(sessionId, viewer.user.id);
  if (session.status !== "in_progress") return;
  await createAdminClient().from("speaking_sessions").update({ status: "abandoned" }).eq("id", sessionId).eq("status", "in_progress");
}

export async function retrySpeakingEvaluation(viewer: Viewer, sessionId: string) {
  const { session } = await loadSession(sessionId, viewer.user.id);
  if (session.status !== "failed" && session.status !== "completed") throw new ApiError(409, "This session is not waiting for evaluation.");
  if (!isAiConfigured()) throw new ApiError(503, "AI evaluation is not configured on this server yet.", "ai_unavailable");
  after(() => finalizeSpeakingSession(sessionId));
}
