"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const ids = z.array(z.string().uuid()).min(1).max(200);

/** Runs as the user: RLS limits rows to their own and the column grant allows only read_at. */
export async function markNotificationsRead(notificationIds: string[] | "all"): Promise<{ error?: string }> {
  const viewer = await requireViewer();
  const supabase = await createClient();
  let q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", viewer.user.id).is("read_at", null);
  if (notificationIds !== "all") {
    const parsed = ids.safeParse(notificationIds);
    if (!parsed.success) return { error: "Invalid request." };
    q = q.in("id", parsed.data);
  }
  const { error } = await q;
  if (error) return { error: "Could not update notifications." };
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function deleteNotification(id: string): Promise<{ error?: string }> {
  const viewer = await requireViewer();
  if (!z.string().uuid().safeParse(id).success) return { error: "Invalid request." };
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").delete().eq("id", id).eq("user_id", viewer.user.id);
  if (error) return { error: "Could not delete the notification." };
  revalidatePath("/dashboard", "layout");
  return {};
}
