import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, parseJson, requireApiViewer, enforceRateLimit, ApiError } from "@/lib/api";
import { saveWritingResponse } from "@/features/tests/attempts";

const schema = z.object({ sectionId: z.string().uuid(), content: z.string().max(20000) });

export const POST = handle(async (request: Request, ctx: RouteContext<"/api/attempts/[id]/writing">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Attempt not found.");
  await enforceRateLimit(`autosave:${viewer.user.id}`, 240, 60);
  const { sectionId, content } = await parseJson(request, schema);
  await saveWritingResponse(id, viewer.user.id, sectionId, content);
  return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
});
