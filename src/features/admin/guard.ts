import "server-only";
import { getViewer, type Viewer } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";

export interface ActionResult<T = undefined> {
  error?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
}

export class AdminAuthError extends Error {}

/**
 * Server-side authorisation for every admin action. Roles come from the
 * database for the verified session user; nothing from the client is trusted.
 */
export async function requireAdminActor(opts: { superAdmin?: boolean } = {}): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer || viewer.profile.is_suspended || !viewer.isAdmin) throw new AdminAuthError("Forbidden.");
  if (opts.superAdmin && !viewer.isSuperAdmin) throw new AdminAuthError("Only super admins can do this.");
  return viewer;
}

export async function audit(actorId: string, action: string, targetType: string, targetId: string | null, details: Record<string, unknown> = {}) {
  const { error } = await createAdminClient().from("admin_audit_log").insert({ actor_id: actorId, action, target_type: targetType, target_id: targetId, details });
  if (error) console.error("[audit] insert failed", error.message);
}

/** Wraps an action body: converts auth failures into a result instead of throwing. */
export async function adminAction<T>(fn: (viewer: Viewer) => Promise<ActionResult<T>>, opts: { superAdmin?: boolean } = {}): Promise<ActionResult<T>> {
  let viewer: Viewer;
  try {
    viewer = await requireAdminActor(opts);
  } catch (e) {
    return { error: e instanceof AdminAuthError ? e.message : "Forbidden." };
  }
  try {
    return await fn(viewer);
  } catch (e) {
    console.error("[admin] action failed", e);
    return { error: "Something went wrong. Please try again." };
  }
}

export function zodFieldErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}
