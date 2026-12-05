import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, parseJson, requireApiViewer, enforceRateLimit, ApiError } from "@/lib/api";
import { saveAnswers } from "@/features/tests/attempts";

const schema = z.object({
  answers: z
    .array(z.object({ questionId: z.string().uuid(), answer: z.string().max(300).nullable(), flagged: z.boolean() }))
    .min(1)
    .max(60),
});

/** Autosave answers for the currently open part of the test. */
export const POST = handle(async (request: Request, ctx: RouteContext<"/api/attempts/[id]/answers">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Attempt not found.");
  await enforceRateLimit(`autosave:${viewer.user.id}`, 240, 60);
  const { answers } = await parseJson(request, schema);
  await saveAnswers(id, viewer.user.id, answers);
  return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
});
