import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { isAiConfigured } from "@/lib/server-env";
import { AIRequestError, AIUnavailableError } from "@/lib/ai/gemini";
import { explainMistake } from "@/features/grammar/service";

export const maxDuration = 60;

const schema = z.object({
  exerciseId: z.string().max(20),
  userAnswer: z.string().max(200),
  language: z.enum(["en", "uz", "ru"]),
});

export const POST = handle(async (request: Request, ctx: RouteContext<"/api/grammar/[slug]/explain">) => {
  const viewer = await requireApiViewer();
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) throw new ApiError(404, "Lesson not found.");
  if (!isAiConfigured()) throw new ApiError(503, "AI explanations aren't available because AI is not configured.", "ai_unavailable");
  await enforceRateLimit(`grammar-ai:${viewer.user.id}`, 10, 60);
  const body = await parseJson(request, schema);
  try {
    return NextResponse.json(await explainMistake(viewer, { slug, ...body }));
  } catch (err) {
    if (err instanceof AIUnavailableError || err instanceof AIRequestError) throw new ApiError(503, err.message, "ai_unavailable");
    throw err;
  }
});
