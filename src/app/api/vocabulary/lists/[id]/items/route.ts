import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ vocabularyId: z.string().uuid(), add: z.boolean() });

export const POST = handle(async (request: Request, ctx: RouteContext<"/api/vocabulary/lists/[id]/items">) => {
  const viewer = await requireApiViewer();
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) throw new ApiError(404, "List not found.");
  await enforceRateLimit(`vocab-list-items:${viewer.user.id}`, 60, 60);
  const { vocabularyId, add } = await parseJson(request, schema);
  const supabase = await createClient();
  if (add) {
    const { error } = await supabase.from("word_list_items").upsert({ list_id: id, vocabulary_id: vocabularyId }, { onConflict: "list_id,vocabulary_id", ignoreDuplicates: true });
    if (error) throw new ApiError(404, "List not found.");
  } else {
    await supabase.from("word_list_items").delete().eq("list_id", id).eq("vocabulary_id", vocabularyId);
  }
  return NextResponse.json({ ok: true });
});
