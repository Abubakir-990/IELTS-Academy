import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, parseJson, requireApiViewer, enforceRateLimit } from "@/lib/api";
import { startAttempt } from "@/features/tests/attempts";

const schema = z.object({ testId: z.string().uuid(), mode: z.enum(["exam", "practice"]) });

/** Start (or resume) a test attempt. */
export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  await enforceRateLimit(`attempt-start:${viewer.user.id}`, 20, 3600);
  const { testId, mode } = await parseJson(request, schema);
  const id = await startAttempt(viewer, testId, mode);
  return NextResponse.json({ id });
});
