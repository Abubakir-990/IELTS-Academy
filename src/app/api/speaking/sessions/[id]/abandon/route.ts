import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle, requireApiViewer } from "@/lib/api";
import { abandonSession } from "@/features/speaking/service";

export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/speaking/sessions/[id]/abandon">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Speaking session not found.");
  await abandonSession(viewer, id);
  return NextResponse.json({ ok: true });
});
