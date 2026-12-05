import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { notify } from "@/services/notifications";
import type { AchievementCode } from "@/config/gamification";

export interface ActivityInput {
  userId: string;
  skill: "listening" | "reading" | "writing" | "speaking" | "overall" | "vocabulary" | "grammar";
  sourceType: "test_attempt" | "writing" | "speaking" | "diagnostic" | "grammar" | "vocabulary" | "study_task" | "lesson";
  sourceId?: string | null;
  band?: number | null;
  /** Percentage, 0–100. */
  accuracy?: number | null;
  minutes?: number;
  xp?: number;
}

/** Local calendar date (yyyy-mm-dd) in the learner's timezone. */
export function localDate(timezone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export async function getUserTimezone(userId: string): Promise<string> {
  const { data } = await createAdminClient().from("user_preferences").select("timezone").eq("user_id", userId).maybeSingle();
  return (data?.timezone as string | undefined) ?? "UTC";
}

/**
 * Records a learning activity: progress record (idempotent per source),
 * XP, streak and achievements. All server-side — never trust client XP.
 */
export async function recordActivity(input: ActivityInput): Promise<{ recorded: boolean; newAchievements: string[] }> {
  const admin = createAdminClient();
  const { error } = await admin.from("progress_records").insert({
    user_id: input.userId,
    skill: input.skill,
    source_type: input.sourceType,
    source_id: input.sourceId ?? null,
    band: input.band ?? null,
    accuracy: input.accuracy === null || input.accuracy === undefined ? null : Math.round(input.accuracy * 100) / 100,
    minutes_spent: Math.max(0, Math.min(600, Math.round(input.minutes ?? 0))),
    xp_awarded: Math.max(0, Math.round(input.xp ?? 0)),
  });
  if (error) {
    if (error.code === "23505") return { recorded: false, newAchievements: [] }; // already recorded
    console.error("[gamification] progress insert failed", error.message);
    return { recorded: false, newAchievements: [] };
  }
  if (input.xp && input.xp > 0) {
    await admin.rpc("award_xp", { p_user: input.userId, p_amount: Math.round(input.xp) });
  }
  const tz = await getUserTimezone(input.userId);
  await autoCompletePlanTask(input, localDate(tz));
  const { data: streak } = await admin.rpc("touch_streak", { p_user: input.userId, p_today: localDate(tz) });
  if (typeof streak === "number" && [3, 7, 14, 30, 60, 100].includes(streak)) {
    await notify(input.userId, "streak", `${streak}-day streak! 🔥`, "Keep it going — consistency is the fastest way to a higher band.", "/dashboard/achievements");
  }
  const newAchievements = await evaluateAchievements(input.userId);
  return { recorded: true, newAchievements };
}

/** When a learner does an activity, tick off today's first matching pending plan task. */
async function autoCompletePlanTask(input: ActivityInput, today: string) {
  if (input.sourceType === "study_task" || input.sourceType === "diagnostic") return;
  const skill = input.skill === "overall" && input.sourceType === "test_attempt" ? "mock" : input.skill;
  const admin = createAdminClient();
  const { data: task } = await admin
    .from("study_plan_tasks")
    .select("id, study_plans!inner(status)")
    .eq("user_id", input.userId)
    .eq("scheduled_date", today)
    .eq("skill", skill)
    .eq("status", "pending")
    .eq("study_plans.status", "active")
    .order("sort_order")
    .limit(1)
    .maybeSingle();
  if (task) {
    await admin.from("study_plan_tasks").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", task.id);
  }
}

type Admin = ReturnType<typeof createAdminClient>;
type CountQuery = ReturnType<ReturnType<Admin["from"]>["select"]>;

async function count(table: string, filter: (q: CountQuery) => PromiseLike<{ count: number | null }>): Promise<number> {
  const base = createAdminClient().from(table).select("*", { count: "exact", head: true });
  const { count: c } = await filter(base);
  return c ?? 0;
}

/** Checks every achievement the user has not yet earned and grants new ones. */
export async function evaluateAchievements(userId: string): Promise<string[]> {
  const admin = createAdminClient();
  const [{ data: all }, { data: earned }, { data: profile }] = await Promise.all([
    admin.from("achievements").select("id, code, title, xp_reward"),
    admin.from("user_achievements").select("achievement_id").eq("user_id", userId),
    admin.from("profiles").select("current_streak, longest_streak").eq("id", userId).single(),
  ]);
  if (!all) return [];
  const earnedIds = new Set((earned ?? []).map((e) => e.achievement_id as string));
  const pending = all.filter((a) => !earnedIds.has(a.id as string));
  if (pending.length === 0) return [];

  const streak = Math.max(profile?.current_streak ?? 0, profile?.longest_streak ?? 0);
  const checks: Partial<Record<AchievementCode, () => Promise<boolean>>> = {
    diagnostic_done: async () => (await count("diagnostic_attempts", (q) => q.eq("user_id", userId))) > 0,
    first_test: async () => (await count("test_attempts", (q) => q.eq("user_id", userId).eq("status", "submitted"))) > 0,
    first_essay: async () => (await count("writing_submissions", (q) => q.eq("user_id", userId).neq("status", "draft"))) > 0,
    first_speaking: async () =>
      (await count("speaking_sessions", (q) => q.eq("user_id", userId).in("status", ["completed", "evaluating", "evaluated"]))) > 0,
    first_speaking_mock: async () =>
      (await count("speaking_sessions", (q) =>
        q.eq("user_id", userId).eq("mode", "full").in("status", ["completed", "evaluating", "evaluated"]),
      )) > 0,
    full_mock: async () => {
      const { data } = await admin
        .from("test_attempts")
        .select("id, mock_tests!inner(test_type)")
        .eq("user_id", userId)
        .eq("status", "submitted")
        .eq("mock_tests.test_type", "full")
        .limit(1);
      return (data?.length ?? 0) > 0;
    },
    streak_3: async () => streak >= 3,
    streak_7: async () => streak >= 7,
    streak_30: async () => streak >= 30,
    words_25: async () => (await count("user_vocabulary", (q) => q.eq("user_id", userId).eq("status", "mastered"))) >= 25,
    words_100: async () => (await count("user_vocabulary", (q) => q.eq("user_id", userId).eq("status", "mastered"))) >= 100,
    grammar_10: async () => (await count("grammar_attempts", (q) => q.eq("user_id", userId))) >= 10,
    band_7: async () =>
      (await count("progress_records", (q) => q.eq("user_id", userId).in("skill", ["overall", "listening", "reading", "writing", "speaking"]).gte("band", 7))) > 0,
  };

  const granted: string[] = [];
  for (const a of pending) {
    const check = checks[a.code as AchievementCode];
    if (!check || !(await check())) continue;
    const { error } = await admin.from("user_achievements").insert({ user_id: userId, achievement_id: a.id });
    if (error) continue; // concurrent grant
    granted.push(a.code as string);
    if (a.xp_reward > 0) await admin.rpc("award_xp", { p_user: userId, p_amount: a.xp_reward });
    await notify(userId, "achievement", `Achievement unlocked: ${a.title}`, `+${a.xp_reward} XP`, "/dashboard/achievements");
  }
  return granted;
}
