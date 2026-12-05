import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { generateStudyPlan, type PlanInputs } from "@/features/study-plans/generator";
import { getSkillBands } from "@/features/analytics/bands";
import { getUserTimezone, localDate } from "@/services/gamification";
import { notify } from "@/services/notifications";
import type { Profile } from "@/types/domain";

export async function buildPlanInputs(profile: Profile): Promise<PlanInputs> {
  const bands = await getSkillBands(profile.id);
  const tz = await getUserTimezone(profile.id);
  return {
    startDate: localDate(tz),
    examDate: profile.exam_date,
    targetBand: profile.target_band ?? 6.5,
    dailyMinutes: profile.daily_study_minutes ?? 45,
    weakestSkill: profile.weakest_skill,
    bands: bands.current,
    overallEstimate: bands.overall,
    examTrack: profile.exam_track,
  };
}

/**
 * Archives the active plan and creates a new one from the user's current data.
 * `coachNote` is an optional AI-written note (added by the caller if AI is configured).
 */
export async function createStudyPlan(profile: Profile, opts: { coachNote?: string | null; reason?: string } = {}) {
  const admin = createAdminClient();
  const inputs = await buildPlanInputs(profile);
  const plan = generateStudyPlan(inputs);

  await admin.from("study_plans").update({ status: "archived" }).eq("user_id", profile.id).eq("status", "active");

  const { data: created, error } = await admin
    .from("study_plans")
    .insert({
      user_id: profile.id,
      status: "active",
      start_date: plan.startDate,
      end_date: plan.endDate,
      inputs: { ...inputs, priorities: plan.priorities },
      weekly_goals: plan.weeklyGoals,
      summary: plan.summary,
      coach_note: opts.coachNote ?? null,
      generated_by: opts.coachNote ? "ai" : "rules",
    })
    .select("id")
    .single();
  if (error || !created) throw new Error(`Could not create study plan: ${error?.message}`);

  const { error: taskError } = await admin.from("study_plan_tasks").insert(
    plan.tasks.map((t) => ({
      plan_id: created.id,
      user_id: profile.id,
      scheduled_date: t.scheduledDate,
      skill: t.skill,
      activity_type: t.activityType,
      title: t.title,
      description: t.description,
      duration_minutes: t.durationMinutes,
      href: t.href,
      sort_order: t.sortOrder,
    })),
  );
  if (taskError) throw new Error(`Could not create plan tasks: ${taskError.message}`);

  await notify(
    profile.id,
    "study_plan",
    opts.reason ?? "Your study plan is ready",
    plan.summary,
    "/dashboard/study-plan",
  );
  return { id: created.id as string, plan };
}

/** Moves overdue pending tasks to today and the following days (keeps order). */
export async function rescheduleOverdue(userId: string): Promise<number> {
  const admin = createAdminClient();
  const today = localDate(await getUserTimezone(userId));
  const { data: plan } = await admin.from("study_plans").select("id, end_date").eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!plan) return 0;
  const { data: overdue } = await admin
    .from("study_plan_tasks")
    .select("id, scheduled_date")
    .eq("plan_id", plan.id)
    .eq("status", "pending")
    .lt("scheduled_date", today)
    .order("scheduled_date");
  if (!overdue?.length) return 0;
  // Spread overdue tasks over the next few days, at most 2 extra per day.
  for (let i = 0; i < overdue.length; i++) {
    const offset = Math.floor(i / 2);
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + offset);
    const date = d.toISOString().slice(0, 10);
    await admin.from("study_plan_tasks").update({ scheduled_date: date }).eq("id", overdue[i]!.id);
    if (date > plan.end_date) await admin.from("study_plans").update({ end_date: date }).eq("id", plan.id);
  }
  return overdue.length;
}
