import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { reviewWord } from "@/features/vocabulary/service";

const schema = z.object({ vocabularyId: z.string().uuid(), grade: z.enum(["again", "hard", "good", "easy"]) });

export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  await enforceRateLimit(`vocab-review:${viewer.user.id}`, 120, 60);
  const { vocabularyId, grade } = await parseJson(request, schema);
  return NextResponse.json(await reviewWord(viewer, vocabularyId, grade));
});
