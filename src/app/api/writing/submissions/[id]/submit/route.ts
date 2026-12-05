import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { MAX_CONTENT, submitDraft } from "@/features/writing/service";

// The AI evaluation started with after() runs within this invocation.
export const maxDuration = 120;

const schema = z.object({ content: z.string().max(MAX_CONTENT), timeSpentSeconds: z.number().int().min(0).max(24 * 3600) });

/** Submit a practice response for AI evaluation (runs after the response is sent). */
export const POST = handle(async (request: Request, ctx: RouteContext<"/api/writing/submissions/[id]/submit">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Submission not found.");
  await enforceRateLimit(`writing-submit:${viewer.user.id}`, 10, 300);
  const body = await parseJson(request, schema);
  return NextResponse.json({ ...(await submitDraft(viewer, id, body)), url: `/dashboard/writing/submissions/${id}` });
});
