import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle, requireApiViewer } from "@/lib/api";
import { loadSession, publicState } from "@/features/speaking/service";

export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/speaking/sessions/[id]">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Speaking session not found.");
  return NextResponse.json(publicState(await loadSession(id, viewer.user.id)));
});
