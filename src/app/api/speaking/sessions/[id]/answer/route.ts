import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, requireApiViewer } from "@/lib/api";
import { answerTurn } from "@/features/speaking/service";

// Transcription + the examiner follow-up, and (after the last answer) the
// background evaluation started with after(), all run in this invocation.
export const maxDuration = 180;

const fields = z.object({
  turnIndex: z.coerce.number().int().min(0).max(200),
  durationSeconds: z.coerce.number().min(0).max(600),
});

/** Upload the recording for the pending question (multipart/form-data). */
export const POST = handle(async (request: Request, ctx: RouteContext<"/api/speaking/sessions/[id]/answer">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Speaking session not found.");
  await enforceRateLimit(`speaking-answer:${viewer.user.id}`, 30, 300);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new ApiError(400, "Invalid upload.");
  }
  const file = form.get("audio");
  if (!(file instanceof File)) throw new ApiError(400, "No recording was attached.");
  const parsed = fields.safeParse({ turnIndex: form.get("turnIndex"), durationSeconds: form.get("durationSeconds") });
  if (!parsed.success) throw new ApiError(400, "Invalid upload.");
  return NextResponse.json(await answerTurn(viewer, id, { ...parsed.data, file }));
});
