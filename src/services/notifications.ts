import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

export type NotificationType =
  | "daily_reminder"
  | "evaluation_completed"
  | "study_plan"
  | "new_test"
  | "achievement"
  | "streak"
  | "announcement"
  | "system"
  | "community";

const PREFERENCE_FOR: Partial<Record<NotificationType, string>> = {
  daily_reminder: "daily_reminder",
  evaluation_completed: "notify_evaluations",
  study_plan: "notify_study_plan",
  new_test: "notify_new_tests",
  achievement: "notify_achievements",
  streak: "notify_streak",
};

/** Creates an in-app notification if the user's preferences allow it. */
export async function notify(
  userId: string,
  type: NotificationType,
  title: string,
  body?: string,
  href?: string,
): Promise<void> {
  const admin = createAdminClient();
  const pref = PREFERENCE_FOR[type];
  if (pref) {
    const { data } = await admin.from("user_preferences").select(pref).eq("user_id", userId).maybeSingle();
    if (data && (data as unknown as Record<string, boolean>)[pref] === false) return;
  }
  const { error } = await admin.from("notifications").insert({
    user_id: userId,
    type,
    title: title.slice(0, 160),
    body: body?.slice(0, 1000) ?? null,
    href: href ?? null,
  });
  if (error) console.error("[notify] insert failed", error.message);
}

/** Fan-out a notification to many users (e.g. a new test or announcement). */
export async function notifyMany(
  userIds: string[],
  type: NotificationType,
  title: string,
  body?: string,
  href?: string,
): Promise<number> {
  if (userIds.length === 0) return 0;
  const admin = createAdminClient();
  let allowed = userIds;
  const pref = PREFERENCE_FOR[type];
  if (pref) {
    const { data } = await admin.from("user_preferences").select(`user_id, ${pref}`).in("user_id", userIds);
    const optedOut = new Set(
      ((data ?? []) as unknown as Record<string, unknown>[]).filter((r) => r[pref] === false).map((r) => r.user_id as string),
    );
    allowed = userIds.filter((id) => !optedOut.has(id));
  }
  const rows = allowed.map((user_id) => ({ user_id, type, title, body: body ?? null, href: href ?? null }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await admin.from("notifications").insert(rows.slice(i, i + 500));
    if (error) console.error("[notifyMany] insert failed", error.message);
  }
  return rows.length;
}
