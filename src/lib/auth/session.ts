import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { isAdmin, isSuperAdmin } from "@/lib/auth/permissions";
import { effectivePlan } from "@/config/plans";
import type { AppRole, PlanTier, Profile } from "@/types/domain";

export interface SessionUser {
  id: string;
  email: string;
}

export interface Viewer {
  user: SessionUser;
  profile: Profile;
  roles: AppRole[];
  plan: PlanTier;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

/** Verified session user (JWT claims checked by Supabase), memoised per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Always per-request: pages that depend on the session must never be prerendered,
  // even in a build where Supabase isn't configured.
  await connection();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? "" };
});

/** Profile + roles + plan for the current user, memoised per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const [profileRes, rolesRes, subRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase.from("subscriptions").select("plan, status, current_period_end").eq("user_id", user.id).maybeSingle(),
  ]);
  if (!profileRes.data) return null;
  const roles = ((rolesRes.data ?? []) as { role: AppRole }[]).map((r) => r.role);
  const profile = profileRes.data as Profile;
  profile.target_band = profile.target_band === null ? null : Number(profile.target_band);
  const plan = effectivePlan(subRes.data);
  return { user, profile, roles, plan, isAdmin: isAdmin(roles), isSuperAdmin: isSuperAdmin(roles) };
});

/** For pages/layouts: redirects unauthenticated or suspended users. */
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.profile.is_suspended) redirect("/suspended");
  return viewer;
}

/** For student pages: also requires completed onboarding. */
export async function requireOnboardedViewer(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.profile.onboarding_completed) redirect("/onboarding");
  return viewer;
}

/** For admin pages: 404 for non-admins so the admin area is not discoverable. */
export async function requireAdminViewer(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isAdmin) notFound();
  return viewer;
}
