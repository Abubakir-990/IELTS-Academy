"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/auth/session";
import { onboardingSchema, type OnboardingInput } from "@/lib/validations/auth";
import { scoreDiagnostic } from "@/features/diagnostic/scoring";
import { DIAGNOSTIC_QUESTIONS } from "@/features/diagnostic/questions";
import { recordActivity } from "@/services/gamification";
import { createStudyPlan } from "@/features/study-plans/service";
import { XP } from "@/config/gamification";

export interface OnboardingState {
  error?: string;
}

/** Saves onboarding preferences (steps 1–7). Runs as the user under RLS. */
export async function saveOnboardingPreferences(input: OnboardingInput & { timezone?: string }): Promise<OnboardingState> {
  const viewer = await requireViewer();
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your answers." };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      english_level: v.englishLevel,
      target_band: v.targetBand,
      exam_track: v.examTrack,
      exam_date: v.examDate ?? null,
      daily_study_minutes: v.dailyStudyMinutes,
      weakest_skill: v.weakestSkill,
      onboarding_step: 8,
    })
    .eq("id", viewer.user.id);
  if (error) return { error: "We could not save your answers. Please try again." };

  const tz = typeof input.timezone === "string" && isValidTimeZone(input.timezone) ? input.timezone : null;
  if (tz) await supabase.from("user_preferences").update({ timezone: tz }).eq("user_id", viewer.user.id);
  return {};
}

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz.length <= 64;
  } catch {
    return false;
  }
}

const diagnosticSchema = z.record(z.string().max(8), z.number().int().min(0).max(5));

async function finishOnboarding(userId: string) {
  const supabase = await createClient();
  await supabase.from("profiles").update({ onboarding_completed: true, onboarding_step: 10 }).eq("id", userId);
}

/** Scores the diagnostic on the server, stores it and creates the first plan. */
export async function submitDiagnostic(answers: Record<string, number>): Promise<OnboardingState> {
  const viewer = await requireViewer();
  const parsed = diagnosticSchema.safeParse(answers);
  if (!parsed.success) return { error: "Invalid answers." };
  const known = new Set(DIAGNOSTIC_QUESTIONS.map((q) => q.id));
  const clean = Object.fromEntries(Object.entries(parsed.data).filter(([k]) => known.has(k)));

  const result = scoreDiagnostic(clean);
  const admin = createAdminClient();
  const { data: attempt, error } = await admin
    .from("diagnostic_attempts")
    .insert({
      user_id: viewer.user.id,
      answers: clean,
      score: result.score,
      total: result.total,
      skill_breakdown: result.breakdown,
      estimated_band: result.band,
      estimated_level: result.level,
    })
    .select("id")
    .single();
  if (error || !attempt) return { error: "We could not save your diagnostic. Please try again." };

  await recordActivity({
    userId: viewer.user.id,
    skill: "overall",
    sourceType: "diagnostic",
    sourceId: attempt.id,
    band: result.band,
    accuracy: (result.score / result.total) * 100,
    minutes: 15,
    xp: XP.diagnostic,
  });
  await finishOnboarding(viewer.user.id);

  const { data: fresh } = await admin.from("profiles").select("*").eq("id", viewer.user.id).single();
  if (fresh) {
    try {
      await createStudyPlan({ ...fresh, target_band: fresh.target_band === null ? null : Number(fresh.target_band) }, {
        reason: "Your personal study plan is ready",
      });
    } catch (e) {
      console.error("[onboarding] plan generation failed", e);
    }
  }
  redirect(`/onboarding/result?id=${attempt.id}`);
}

/** Completes onboarding without the diagnostic. */
export async function skipDiagnostic(): Promise<void> {
  const viewer = await requireViewer();
  await finishOnboarding(viewer.user.id);
  const { data: fresh } = await createAdminClient().from("profiles").select("*").eq("id", viewer.user.id).single();
  if (fresh) {
    try {
      await createStudyPlan({ ...fresh, target_band: fresh.target_band === null ? null : Number(fresh.target_band) });
    } catch (e) {
      console.error("[onboarding] plan generation failed", e);
    }
  }
  redirect("/dashboard?welcome=1");
}
