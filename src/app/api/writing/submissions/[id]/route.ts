import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { MAX_CONTENT, saveDraft, submissionStatus } from "@/features/writing/service";

const saveSchema = z.object({
  content: z.string().max(MAX_CONTENT),
  timeSpentSeconds: z.number().int().min(0).max(24 * 3600),
  snapshot: z.boolean().optional(),
});

function idFrom(id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Submission not found.");
  return id;
}

export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/writing/submissions/[id]">) => {
  const viewer = await requireApiViewer();
  const id = idFrom((await ctx.params).id);
  return NextResponse.json(await submissionStatus(viewer, id));
});

/** Autosave a practice draft. */
export const PATCH = handle(async (request: Request, ctx: RouteContext<"/api/writing/submissions/[id]">) => {
  const viewer = await requireApiViewer();
  const id = idFrom((await ctx.params).id);
  await enforceRateLimit(`writing-save:${viewer.user.id}`, 60, 60);
  const body = await parseJson(request, saveSchema);
  return NextResponse.json(await saveDraft(viewer, id, body));
});
