import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { createSession } from "@/features/speaking/service";

const schema = z.object({
  mode: z.enum(["full", "part1", "part2", "part3"]),
  attemptId: z.string().uuid().optional(),
  topicId: z.string().uuid().optional(),
});

/** Start (or resume) a speaking session. */
export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  await enforceRateLimit(`speaking-start:${viewer.user.id}`, 10, 300);
  const body = await parseJson(request, schema);
  return NextResponse.json(await createSession(viewer, body));
});
