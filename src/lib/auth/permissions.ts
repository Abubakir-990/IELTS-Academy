import type { AppRole } from "@/types/domain";

/** Pure permission rules (unit-tested). Enforcement happens server-side. */
export function isAdmin(roles: readonly AppRole[]): boolean {
  return roles.includes("admin") || roles.includes("super_admin");
}

export function isSuperAdmin(roles: readonly AppRole[]): boolean {
  return roles.includes("super_admin");
}

/**
 * Who may change roles:
 * - Only super admins may grant or revoke `admin`.
 * - `super_admin` is never granted through the app (only via the secure bootstrap script).
 * - Nobody may change their own roles through the app.
 */
export function canChangeRole(params: {
  actorId: string;
  actorRoles: readonly AppRole[];
  targetId: string;
  role: AppRole;
}): { ok: true } | { ok: false; reason: string } {
  const { actorId, actorRoles, targetId, role } = params;
  if (actorId === targetId) return { ok: false, reason: "You cannot change your own roles." };
  if (role === "super_admin") return { ok: false, reason: "Super admin can only be assigned with the bootstrap script." };
  if (role === "student") return { ok: false, reason: "The student role is permanent." };
  if (!isSuperAdmin(actorRoles)) return { ok: false, reason: "Only super admins can manage administrator roles." };
  return { ok: true };
}

/** Admins may suspend students; only super admins may suspend admins; nobody suspends themselves or a super admin. */
export function canSuspend(params: {
  actorId: string;
  actorRoles: readonly AppRole[];
  targetId: string;
  targetRoles: readonly AppRole[];
}): { ok: true } | { ok: false; reason: string } {
  const { actorId, actorRoles, targetId, targetRoles } = params;
  if (!isAdmin(actorRoles)) return { ok: false, reason: "Forbidden." };
  if (actorId === targetId) return { ok: false, reason: "You cannot suspend yourself." };
  if (isSuperAdmin(targetRoles)) return { ok: false, reason: "Super admins cannot be suspended." };
  if (isAdmin(targetRoles) && !isSuperAdmin(actorRoles)) {
    return { ok: false, reason: "Only super admins can suspend administrators." };
  }
  return { ok: true };
}

/** Only allow same-origin relative redirects (prevents open redirects). */
export function safeRedirectPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(next)) return fallback;
  return next;
}
