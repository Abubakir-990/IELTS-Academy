import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle, parseJson, requireApiViewer } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

const renameSchema = z.object({ title: z.string().trim().min(1).max(120) });

function check(id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "Conversation not found.");
}

/** Rename. Uses the learner's own session, so RLS + column grants enforce ownership. */
export const PATCH = handle(async (request: Request, ctx: RouteContext<"/api/tutor/conversations/[id]">) => {
  await requireApiViewer();
  const { id } = await ctx.params;
  check(id);
  const { title } = await parseJson(request, renameSchema);
  const supabase = await createClient();
  const { data, error } = await supabase.from("tutor_conversations").update({ title }).eq("id", id).select("id");
  if (error || !data?.length) throw new ApiError(404, "Conversation not found.");
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async (_request: Request, ctx: RouteContext<"/api/tutor/conversations/[id]">) => {
  await requireApiViewer();
  const { id } = await ctx.params;
  check(id);
  const supabase = await createClient();
  const { data, error } = await supabase.from("tutor_conversations").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new ApiError(404, "Conversation not found.");
  return NextResponse.json({ ok: true });
});
