"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import { recordActivity } from "@/services/gamification";
import { createStudyPlan, rescheduleOverdue } from "@/features/study-plans/service";
import { writeCoachNote } from "@/lib/ai/services/study-plan-generator";
import { XP } from "@/config/gamification";
import { checkRateLimit } from "@/lib/rate-limit";

const idSchema = z.string().uuid();

export async function setTaskStatus(taskId: string, status: "completed" | "pending" | "skipped"): Promise<{ error?: string }> {
  const viewer = await requireViewer();
  if (!idSchema.safeParse(taskId).success || !["completed", "pending", "skipped"].includes(status)) return { error: "Invalid task." };
  const admin = createAdminClient();
  const { data: task } = await admin.from("study_plan_tasks").select("id, user_id, status, skill").eq("id", taskId).maybeSingle();
  if (!task || task.user_id !== viewer.user.id) return { error: "Task not found." };
  const { error } = await admin
    .from("study_plan_tasks")
    .update({ status, completed_at: status === "completed" ? new Date().toISOString() : null })
    .eq("id", taskId);
  if (error) return { error: "Could not update the task." };
  // XP once per task (idempotent via progress_records unique source).
  if (status === "completed" && task.status !== "completed") {
    await recordActivity({ userId: viewer.user.id, skill: "overall", sourceType: "study_task", sourceId: taskId, minutes: 0, xp: XP.studyTask });
  }
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/study-plan");
  return {};
}

export async function regeneratePlan(): Promise<{ error?: string }> {
  const viewer = await requireViewer();
  if (!(await checkRateLimit(`plan:${viewer.user.id}`, 5, 3600))) return { error: "You can regenerate your plan a few times per hour." };
  try {
    const coachNote = await writeCoachNote(viewer).catch(() => null);
    await createStudyPlan(viewer.profile, { coachNote, reason: "Your study plan was updated" });
  } catch (e) {
    console.error("[plan] regenerate failed", e);
    return { error: "Could not generate a plan. Please try again." };
  }
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/study-plan");
  return {};
}

export async function rescheduleMissed(): Promise<{ error?: string; moved?: number }> {
  const viewer = await requireViewer();
  const moved = await rescheduleOverdue(viewer.user.id);
  revalidatePath("/dashboard/study-plan");
  revalidatePath("/dashboard");
  return { moved };
}
