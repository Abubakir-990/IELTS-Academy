import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ name: z.string().trim().min(1, "Give your list a name.").max(60) });

/** Word lists are user-managed; the learner's own session + RLS enforce ownership. */
export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  await enforceRateLimit(`vocab-lists:${viewer.user.id}`, 20, 60);
  const { name } = await parseJson(request, schema);
  const supabase = await createClient();
  const { count } = await supabase.from("word_lists").select("id", { count: "exact", head: true }).eq("user_id", viewer.user.id);
  if ((count ?? 0) >= 30) throw new ApiError(400, "You can have up to 30 lists.");
  const { data, error } = await supabase.from("word_lists").insert({ user_id: viewer.user.id, name }).select("id").single();
  if (error?.code === "23505") throw new ApiError(409, "You already have a list with that name.");
  if (error || !data) throw new ApiError(500, "Could not create the list.");
  return NextResponse.json({ id: data.id });
});
