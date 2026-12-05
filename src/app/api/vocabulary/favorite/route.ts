import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, handle, parseJson, requireApiViewer } from "@/lib/api";
import { setFavorite } from "@/features/vocabulary/service";

const schema = z.object({ vocabularyId: z.string().uuid(), favorite: z.boolean() });

export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  await enforceRateLimit(`vocab-fav:${viewer.user.id}`, 60, 60);
  const { vocabularyId, favorite } = await parseJson(request, schema);
  await setFavorite(viewer, vocabularyId, favorite);
  return NextResponse.json({ ok: true });
});
