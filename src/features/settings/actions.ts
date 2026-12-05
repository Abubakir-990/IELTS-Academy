"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { requireViewer } from "@/lib/auth/session";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import { profileSchema } from "@/lib/validations/auth";
import { changePasswordSchema, preferencesSchema, type PreferencesInput } from "@/lib/validations/settings";
import type { z } from "zod";

export interface SettingsResult {
  error?: string;
  fieldErrors?: Record<string, string>;
}

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}

/** Runs as the user; the column grant on profiles only allows descriptive fields. */
export async function updateProfile(input: z.input<typeof profileSchema>): Promise<SettingsResult> {
  const viewer = await requireViewer();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { error: "Please check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: v.fullName,
      native_language: v.nativeLanguage,
      english_level: v.englishLevel,
      target_band: v.targetBand,
      exam_track: v.examTrack,
      exam_date: v.examDate ?? null,
      daily_study_minutes: v.dailyStudyMinutes,
      weakest_skill: v.weakestSkill,
    })
    .eq("id", viewer.user.id);
  if (error) return { error: "Could not save your profile." };
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function updatePreferences(input: PreferencesInput): Promise<SettingsResult> {
  const viewer = await requireViewer();
  const parsed = preferencesSchema.safeParse(input);
  if (!parsed.success) return { error: "Please check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("user_preferences")
    .update({
      tutor_language: v.tutorLanguage,
      explanation_language: v.explanationLanguage,
      timezone: v.timezone,
      weekly_goal_minutes: v.weeklyGoalMinutes,
      daily_reminder: v.dailyReminder,
      reminder_time: v.reminderTime,
      notify_achievements: v.notifyAchievements,
      notify_evaluations: v.notifyEvaluations,
      notify_study_plan: v.notifyStudyPlan,
      notify_new_tests: v.notifyNewTests,
      notify_streak: v.notifyStreak,
    })
    .eq("user_id", viewer.user.id);
  if (error) return { error: "Could not save your preferences." };
  revalidatePath("/dashboard", "layout");
  return {};
}

/** Verifies the current password with a throwaway client (no cookies touched), then updates it. */
export async function changePassword(input: { current: string; password: string; confirm: string }): Promise<SettingsResult> {
  const viewer = await requireViewer();
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return { error: "Please check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  if (!(await checkRateLimit(`pwchange:${viewer.user.id}`, 5, 900))) return { error: "Too many attempts. Try again in 15 minutes." };

  const verifier = createSupabaseClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: check, error: checkError } = await verifier.auth.signInWithPassword({ email: viewer.user.email, password: parsed.data.current });
  if (checkError || check.user?.id !== viewer.user.id) {
    return { fieldErrors: { current: "Your current password is incorrect." } };
  }
  await verifier.auth.signOut({ scope: "local" }).catch(() => undefined);

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message.includes("different") ? "Choose a password different from your current one." : "Could not change your password." };
  return {};
}

/** Permanently deletes the account and its data. Super admins must hand over the role first. */
export async function deleteAccount(confirmEmail: string): Promise<SettingsResult> {
  const viewer = await requireViewer();
  if (typeof confirmEmail !== "string" || confirmEmail.trim().toLowerCase() !== viewer.user.email.toLowerCase()) {
    return { fieldErrors: { confirmEmail: "Type your account email exactly to confirm." } };
  }
  if (viewer.isSuperAdmin) return { error: "Super admin accounts can't be deleted here. Transfer the role first." };
  if (!(await checkRateLimit(`delete-account:${viewer.user.id}`, 3, 3600))) return { error: "Too many attempts. Try again later." };

  const admin = createAdminClient();
  // Remove stored recordings first (storage objects are not covered by the DB cascade).
  const bucket = admin.storage.from("speaking-recordings");
  const { data: folders } = await bucket.list(viewer.user.id, { limit: 1000 });
  for (const folder of folders ?? []) {
    const { data: files } = await bucket.list(`${viewer.user.id}/${folder.name}`, { limit: 1000 });
    const paths = (files ?? []).map((f) => `${viewer.user.id}/${folder.name}/${f.name}`);
    if (paths.length) await bucket.remove(paths);
  }
  const { error } = await admin.auth.admin.deleteUser(viewer.user.id);
  if (error) return { error: "Could not delete your account. Please contact support." };

  const supabase = await createClient();
  await supabase.auth.signOut().catch(() => undefined);
  redirect("/?account=deleted");
}
