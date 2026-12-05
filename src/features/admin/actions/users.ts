"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { canChangeRole, canSuspend } from "@/lib/auth/permissions";
import { notify } from "@/services/notifications";
import { adminAction, audit, type ActionResult } from "@/features/admin/guard";
import type { AppRole } from "@/types/domain";

const uuid = z.string().uuid();

async function rolesOf(userId: string): Promise<AppRole[]> {
  const { data } = await createAdminClient().from("user_roles").select("role").eq("user_id", userId);
  return ((data ?? []) as { role: AppRole }[]).map((r) => r.role);
}

export async function setSuspended(userId: string, suspended: boolean, reason: string): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(userId).success) return { error: "Invalid user." };
    const cleanReason = String(reason ?? "").trim().slice(0, 300);
    if (suspended && cleanReason.length < 3) return { fieldErrors: { reason: "Give a short reason." } };
    const check = canSuspend({ actorId: viewer.user.id, actorRoles: viewer.roles, targetId: userId, targetRoles: await rolesOf(userId) });
    if (!check.ok) return { error: check.reason };
    const { error } = await createAdminClient()
      .from("profiles")
      .update({ is_suspended: suspended, suspended_reason: suspended ? cleanReason : null })
      .eq("id", userId);
    if (error) return { error: "Could not update the account." };
    await audit(viewer.user.id, suspended ? "user.suspend" : "user.unsuspend", "user", userId, suspended ? { reason: cleanReason } : {});
    revalidatePath(`/admin/users/${userId}`);
    revalidatePath("/admin/users");
    return {};
  });
}

export async function setAdminRole(userId: string, grant: boolean): Promise<ActionResult> {
  return adminAction(
    async (viewer) => {
      if (!uuid.safeParse(userId).success) return { error: "Invalid user." };
      const check = canChangeRole({ actorId: viewer.user.id, actorRoles: viewer.roles, targetId: userId, role: "admin" });
      if (!check.ok) return { error: check.reason };
      const admin = createAdminClient();
      const { error } = grant
        ? await admin.from("user_roles").upsert({ user_id: userId, role: "admin", granted_by: viewer.user.id }, { onConflict: "user_id,role", ignoreDuplicates: true })
        : await admin.from("user_roles").delete().eq("user_id", userId).eq("role", "admin");
      if (error) return { error: "Could not update roles." };
      await audit(viewer.user.id, grant ? "role.grant_admin" : "role.revoke_admin", "user", userId);
      revalidatePath(`/admin/users/${userId}`);
      return {};
    },
    { superAdmin: true },
  );
}

const planSchema = z.object({
  plan: z.enum(["free", "pro", "premium"]),
  periodEnd: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date"),
});

/** Manual plan assignment (online payments are not connected). */
export async function setPlan(userId: string, input: z.input<typeof planSchema>): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(userId).success) return { error: "Invalid user." };
    const parsed = planSchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: { periodEnd: parsed.error.issues[0]?.message ?? "Invalid" } };
    const { plan, periodEnd } = parsed.data;
    const { error } = await createAdminClient()
      .from("subscriptions")
      .upsert(
        {
          user_id: userId,
          plan,
          status: "active",
          provider: plan === "free" ? null : "manual",
          current_period_end: plan === "free" || !periodEnd ? null : `${periodEnd}T23:59:59Z`,
          updated_by: viewer.user.id,
        },
        { onConflict: "user_id" },
      );
    if (error) return { error: "Could not update the plan." };
    await audit(viewer.user.id, "subscription.set_plan", "user", userId, { plan, periodEnd });
    if (plan !== "free") await notify(userId, "system", `Your plan is now ${plan[0]!.toUpperCase()}${plan.slice(1)}`, "Thanks for studying with IELTS Academy.", "/dashboard/settings");
    revalidatePath(`/admin/users/${userId}`);
    return {};
  });
}
