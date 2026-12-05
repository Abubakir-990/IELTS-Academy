import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, parseJson, requireApiViewer, ApiError, enforceRateLimit } from "@/lib/api";
import { advanceAttempt } from "@/features/tests/attempts";

// The AI evaluation started with after() runs within this invocation.
export const maxDuration = 120;

const schema = z.object({ from: z.enum(["listening", "reading", "writing"]) });

/** Close the current part (listening → reading → writing). */
export const POST = handle(async (request: Request, ctx: RouteContext<"/api/attempts/[id]/advance">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Attempt not found.");
  await enforceRateLimit(`attempt-advance:${viewer.user.id}`, 30, 600);
  const { from } = await parseJson(request, schema);
  const result = await advanceAttempt(id, viewer.user.id, from);
  return NextResponse.json(result);
});
