import "server-only";
import type { Part } from "@google/genai";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api";
import { assertQuota } from "@/lib/quota";
import { generateJson, getSystemPrompt, untrusted } from "@/lib/ai/gemini";
import { DEFAULT_PROMPTS } from "@/lib/ai/prompts";
import { atlasVoiceSchema } from "@/lib/ai/schemas";
import { synthesizeSpeech, VoiceUnavailableError } from "@/lib/ai/elevenlabs";
import { isVoiceConfigured } from "@/lib/server-env";
import { learnerContext } from "@/features/tutor/service";
import { getPersona, type AtlasLanguage, type LanguagePhase } from "@/config/atlas-personas";
import { firstNameOf, personaInstructions, speakableText } from "@/features/atlas-voice/prompt";
import { ALLOWED_AUDIO, baseMime } from "@/features/speaking/flow";
import type { Viewer } from "@/lib/auth/session";

// Vercel caps request bodies at 4.5 MB; a minute of Opus audio is well under 1 MB.
export const MAX_VOICE_BYTES = 4 * 1024 * 1024;
export const MAX_VOICE_SECONDS = 60;
const HISTORY_MESSAGES = 16;

export interface VoiceTurnInput {
  conversationId?: string;
  personaId: string;
  language: AtlasLanguage;
  start?: boolean;
  text?: string;
  audio?: File;
}

export interface VoiceTurnResult {
  conversationId: string;
  transcript: string;
  reply: string;
  corrections: { said: string; better: string; why: string }[];
  hint: string;
  phase: LanguagePhase;
  learnerTurns: number;
  audio: { base64: string; mimeType: string } | null;
  voiceError: string | null;
}

async function ownVoiceConversation(viewer: Viewer, id: string) {
  const { data } = await createAdminClient().from("tutor_conversations").select("id, user_id, mode, persona, language").eq("id", id).maybeSingle();
  if (!data || data.user_id !== viewer.user.id || data.mode !== "voice") throw new ApiError(404, "Conversation not found.");
  return data as { id: string; persona: string | null; language: AtlasLanguage };
}

export async function voiceTurn(viewer: Viewer, input: VoiceTurnInput): Promise<VoiceTurnResult> {
  const admin = createAdminClient();
  let persona = getPersona(input.personaId);
  let language = input.language;

  // The opening greeting costs nothing from the allowance but needs some left.
  await assertQuota(viewer.user.id, viewer.plan, "voice");

  let audioPart: Part | null = null;
  if (input.audio) {
    const mime = baseMime(input.audio.type || "");
    if (!ALLOWED_AUDIO.has(mime)) throw new ApiError(415, "Unsupported audio format. Please use a recent version of Chrome, Edge, Firefox or Safari.");
    if (input.audio.size <= 0) throw new ApiError(400, "The recording is empty. Check your microphone and try again.");
    if (input.audio.size > MAX_VOICE_BYTES) throw new ApiError(413, "That recording is too long. Keep each answer under a minute.");
    audioPart = { inlineData: { data: Buffer.from(await input.audio.arrayBuffer()).toString("base64"), mimeType: mime } };
  }
  const typed = input.text?.trim() ?? "";
  if (!input.start && !audioPart && !typed) throw new ApiError(400, "Say or type something first.");

  let conversationId = input.conversationId;
  if (conversationId) {
    const conv = await ownVoiceConversation(viewer, conversationId);
    persona = getPersona(conv.persona ?? "") ?? persona;
    language = conv.language;
  }
  if (!persona) throw new ApiError(400, "Choose who you want to talk to.");
  if (persona.englishOnly) language = "en";
  if (!conversationId) {
    const { data, error } = await admin
      .from("tutor_conversations")
      .insert({ user_id: viewer.user.id, title: `${persona.name} · ${persona.title.en}`, language, mode: "voice", persona: persona.id })
      .select("id")
      .single();
    if (error || !data) throw new ApiError(500, "Could not start the conversation.");
    conversationId = data.id as string;
  }

  const [{ data: history }, { count: learnerTurns }] = await Promise.all([
    admin.from("tutor_messages").select("role, content").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(HISTORY_MESSAGES),
    admin.from("tutor_messages").select("id", { count: "exact", head: true }).eq("conversation_id", conversationId).eq("role", "user"),
  ]);
  const turnsSoFar = learnerTurns ?? 0;
  const opening = Boolean(input.start) || (!history?.length && !audioPart && !typed);

  const { text: personaText, phase } = personaInstructions({
    persona,
    language,
    learnerTurns: turnsSoFar,
    opening,
    firstName: firstNameOf(viewer.profile.full_name),
    learnerContext: await learnerContext(viewer),
  });
  const base = await getSystemPrompt("atlas_voice", DEFAULT_PROMPTS.atlas_voice);
  const transcript = [...(history ?? [])]
    .reverse()
    .map((m) => `${m.role === "assistant" ? "Atlas" : "Learner"}: ${m.content}`)
    .join("\n");

  const parts: Part[] = [
    {
      text: [
        untrusted("transcript", transcript || "(conversation just started)"),
        opening
          ? "Start the conversation now."
          : audioPart
            ? "The learner's new spoken turn is the attached audio. Transcribe it, then reply."
            : `The learner typed instead of speaking:\n${untrusted("student_input", typed.slice(0, 1000))}`,
      ].join("\n\n"),
    },
  ];
  if (audioPart && !opening) parts.push(audioPart);

  const out = await generateJson({
    feature: "atlas_voice",
    userId: viewer.user.id,
    system: `${base}\n\n${personaText}`,
    parts,
    schema: atlasVoiceSchema,
    temperature: 0.85,
    maxOutputTokens: 1024,
    timeoutMs: 35_000,
    retries: 1,
    thinking: "low",
  });

  const learnerSaid = opening ? "" : audioPart ? out.transcript.trim() : typed;
  const heard = learnerSaid.length > 0 && out.learner_language !== "none";
  if (heard) {
    const { error } = await admin.from("tutor_messages").insert({ conversation_id: conversationId, user_id: viewer.user.id, role: "user", content: learnerSaid.slice(0, 4000) });
    if (error) throw new ApiError(500, "Could not save your message.");
  }
  const reply = out.reply.trim();
  await admin.from("tutor_messages").insert({ conversation_id: conversationId, user_id: viewer.user.id, role: "assistant", content: reply.slice(0, 4000) });
  await admin.from("tutor_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);

  let audio: VoiceTurnResult["audio"] = null;
  let voiceError: string | null = null;
  if (isVoiceConfigured()) {
    try {
      audio = await synthesizeSpeech({ userId: viewer.user.id, text: speakableText(reply), voice: persona.voice });
    } catch (err) {
      voiceError = err instanceof VoiceUnavailableError ? err.message : "Atlas's voice is unavailable right now.";
    }
  } else {
    voiceError = "Voice replies aren't configured on this server, so Atlas answers in text.";
  }

  return {
    conversationId,
    transcript: learnerSaid,
    reply,
    corrections: heard ? out.corrections : [],
    hint: out.hint.trim(),
    phase,
    learnerTurns: turnsSoFar + (heard ? 1 : 0),
    audio,
    voiceError,
  };
}
