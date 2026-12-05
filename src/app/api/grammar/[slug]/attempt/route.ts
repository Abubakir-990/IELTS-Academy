import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { submitGrammarQuiz } from "@/features/grammar/service";

const schema = z.object({ answers: z.record(z.string().max(20), z.string().max(200)) });

/** Grade a grammar quiz on the server and release the answers. */
export const POST = handle(async (request: Request, ctx: RouteContext<"/api/grammar/[slug]/attempt">) => {
  const viewer = await requireApiViewer();
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) throw new ApiError(404, "Lesson not found.");
  await enforceRateLimit(`grammar-attempt:${viewer.user.id}`, 20, 300);
  const { answers } = await parseJson(request, schema);
  return NextResponse.json(await submitGrammarQuiz(viewer, slug, answers));
});
