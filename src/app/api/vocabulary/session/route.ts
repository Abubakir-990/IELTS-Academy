import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { finishSession } from "@/features/vocabulary/service";

const schema = z.object({ startedAt: z.iso.datetime() });

/** Close a review/quiz session; XP is computed from server-recorded reviews only. */
export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  await enforceRateLimit(`vocab-session:${viewer.user.id}`, 20, 600);
  const { startedAt } = await parseJson(request, schema);
  return NextResponse.json(await finishSession(viewer, new Date(startedAt)));
});
