import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, requireApiViewer } from "@/lib/api";
import { isAiConfigured } from "@/lib/server-env";
import { AIRequestError, AIUnavailableError } from "@/lib/ai/gemini";
import { PERSONA_IDS } from "@/config/atlas-personas";
import { voiceTurn } from "@/features/atlas-voice/service";

export const maxDuration = 60;

const fields = z.object({
  conversationId: z.string().uuid().optional(),
  persona: z.enum(PERSONA_IDS),
  language: z.enum(["en", "uz", "ru"]),
  start: z.enum(["1"]).optional(),
  text: z.string().max(1000, "Keep typed messages under 1,000 characters.").optional(),
});

/** One Atlas Speak exchange: learner audio (or text) in, persona reply + speech out. */
export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  if (!isAiConfigured()) throw new ApiError(503, "Atlas isn't available because AI is not configured on this server.", "ai_unavailable");
  await enforceRateLimit(`atlas-voice:${viewer.user.id}`, 20, 60);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new ApiError(400, "Invalid request.", "bad_form");
  }
  const str = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" && v !== "" ? v : undefined;
  };
  const parsed = fields.safeParse({ conversationId: str("conversationId"), persona: str("persona"), language: str("language"), start: str("start"), text: str("text") });
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid request.", "validation");
  const audio = form.get("audio");

  try {
    const result = await voiceTurn(viewer, {
      conversationId: parsed.data.conversationId,
      personaId: parsed.data.persona,
      language: parsed.data.language,
      start: parsed.data.start === "1",
      text: parsed.data.text,
      audio: audio instanceof File ? audio : undefined,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AIUnavailableError || err instanceof AIRequestError) throw new ApiError(503, err.message, "ai_unavailable");
    throw err;
  }
});
