import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle, requireApiViewer } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

export const DELETE = handle(async (_request: Request, ctx: RouteContext<"/api/vocabulary/lists/[id]">) => {
  await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "List not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("word_lists").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new ApiError(404, "List not found.");
  return NextResponse.json({ ok: true });
});
