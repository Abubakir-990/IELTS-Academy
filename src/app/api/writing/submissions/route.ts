import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { openDraft } from "@/features/writing/service";

const schema = z.object({ promptId: z.string().uuid() });

/** Open (resume or create) a practice draft for a writing prompt. */
export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  await enforceRateLimit(`writing-open:${viewer.user.id}`, 30, 60);
  const { promptId } = await parseJson(request, schema);
  return NextResponse.json(await openDraft(viewer, promptId));
});
