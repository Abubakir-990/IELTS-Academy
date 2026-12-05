import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { isAiConfigured } from "@/lib/server-env";
import { AIRequestError, AIUnavailableError } from "@/lib/ai/gemini";
import { explain } from "@/features/vocabulary/service";

export const maxDuration = 60;

const schema = z.object({
  word: z.string().trim().min(1).max(80).regex(/^[\p{L}\p{M}'’ .-]+$/u, "Enter a single English word or short phrase."),
  language: z.enum(["en", "uz", "ru"]),
});

export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  if (!isAiConfigured()) throw new ApiError(503, "The vocabulary assistant isn't available because AI is not configured.", "ai_unavailable");
  await enforceRateLimit(`vocab-ai:${viewer.user.id}`, 10, 60);
  const { word, language } = await parseJson(request, schema);
  try {
    return NextResponse.json(await explain(viewer, word, language));
  } catch (err) {
    if (err instanceof AIUnavailableError || err instanceof AIRequestError) throw new ApiError(503, err.message, "ai_unavailable");
    throw err;
  }
});
