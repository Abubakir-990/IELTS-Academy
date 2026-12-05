import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, requireApiViewer } from "@/lib/api";
import { retryEvaluation } from "@/features/writing/service";

// The AI evaluation started with after() runs within this invocation.
export const maxDuration = 120;

export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/writing/submissions/[id]/retry">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Submission not found.");
  await enforceRateLimit(`writing-retry:${viewer.user.id}`, 5, 600);
  return NextResponse.json(await retryEvaluation(viewer, id));
});
