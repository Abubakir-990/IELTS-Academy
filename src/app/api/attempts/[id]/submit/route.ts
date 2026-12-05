import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, requireApiViewer, ApiError, enforceRateLimit } from "@/lib/api";
import { submitAttempt } from "@/features/tests/attempts";

// The AI evaluation started with after() runs within this invocation.
export const maxDuration = 120;

/** Submit and score the attempt (idempotent). */
export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/attempts/[id]/submit">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Attempt not found.");
  await enforceRateLimit(`attempt-submit:${viewer.user.id}`, 30, 600);
  await submitAttempt(id, viewer.user.id);
  return NextResponse.json({ ok: true, resultsUrl: `/dashboard/results/${id}` });
});
