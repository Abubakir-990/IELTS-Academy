import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, requireApiViewer } from "@/lib/api";
import { retrySpeakingEvaluation } from "@/features/speaking/service";

export const maxDuration = 180;

/** Retry a failed evaluation. */
export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/speaking/sessions/[id]/evaluate">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Speaking session not found.");
  await enforceRateLimit(`speaking-retry:${viewer.user.id}`, 5, 600);
  await retrySpeakingEvaluation(viewer, id);
  return NextResponse.json({ ok: true });
});
