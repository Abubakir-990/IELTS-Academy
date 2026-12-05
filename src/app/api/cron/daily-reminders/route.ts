import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { isServiceRoleConfigured, serverEnv } from "@/lib/server-env";
import { isReminderDue } from "@/features/notifications/reminders";

export const maxDuration = 60;

function authorized(req: NextRequest): boolean {
  if (!serverEnv.cronSecret) return false;
  const header = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${serverEnv.cronSecret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Creates in-app "daily reminder" notifications. Called by Vercel Cron with
 * `Authorization: Bearer $CRON_SECRET` (see vercel.json). Safe to run hourly:
 * each learner gets at most one reminder per local day.
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isServiceRoleConfigured()) return NextResponse.json({ error: "Supabase service role is not configured." }, { status: 503 });

  const admin = createAdminClient();
  const now = new Date();
  const since = new Date(now.getTime() - 36 * 3_600_000).toISOString();
  let created = 0;
  let scanned = 0;
  const pageSize = 500;

  for (let from = 0; ; from += pageSize) {
    const { data: prefs, error } = await admin
      .from("user_preferences")
      .select("user_id, timezone, reminder_time, profiles!inner(last_active_date, is_suspended, onboarding_completed)")
      .eq("daily_reminder", true)
      .order("user_id")
      .range(from, from + pageSize - 1);
    if (error) return NextResponse.json({ error: "Could not load preferences." }, { status: 500 });
    if (!prefs?.length) break;
    scanned += prefs.length;

    const ids = prefs.map((p) => p.user_id as string);
    const { data: recent } = await admin
      .from("notifications")
      .select("user_id, created_at")
      .eq("type", "daily_reminder")
      .in("user_id", ids)
      .gte("created_at", since);
    const lastReminder = new Map<string, string>();
    for (const r of recent ?? []) {
      const cur = lastReminder.get(r.user_id);
      if (!cur || r.created_at > cur) lastReminder.set(r.user_id, r.created_at);
    }

    const due = prefs.filter((p) => {
      const prof = (Array.isArray(p.profiles) ? p.profiles[0] : p.profiles) as { last_active_date: string | null; is_suspended: boolean; onboarding_completed: boolean } | undefined;
      if (!prof || prof.is_suspended || !prof.onboarding_completed) return false;
      return isReminderDue(
        { timezone: p.timezone, reminderTime: String(p.reminder_time), lastActiveDate: prof.last_active_date, lastReminderAt: lastReminder.get(p.user_id as string) ?? null },
        now,
      );
    });
    if (due.length) {
      const { error: insertError } = await admin.from("notifications").insert(
        due.map((p) => ({
          user_id: p.user_id,
          type: "daily_reminder",
          title: "Time for today's IELTS practice",
          body: "You haven't studied yet today. A short session keeps your streak going.",
          href: "/dashboard/study-plan",
        })),
      );
      if (insertError) console.error("[cron] reminder insert failed", insertError.message);
      else created += due.length;
    }
    if (prefs.length < pageSize) break;
  }
  return NextResponse.json({ scanned, created });
}
