import { describe, it, expect } from "vitest";
import { canChangeRole, canSuspend, isAdmin, safeRedirectPath } from "@/lib/auth/permissions";
import { levelForXp, xpForLevel, levelProgress } from "@/config/gamification";
import { planAtLeast } from "@/config/plans";

describe("role permissions", () => {
  it("detects admins", () => {
    expect(isAdmin(["student"])).toBe(false);
    expect(isAdmin(["student", "admin"])).toBe(true);
    expect(isAdmin(["student", "super_admin"])).toBe(true);
  });

  it("only super admins grant admin, never to themselves, never super_admin", () => {
    expect(canChangeRole({ actorId: "a", actorRoles: ["super_admin"], targetId: "b", role: "admin" }).ok).toBe(true);
    expect(canChangeRole({ actorId: "a", actorRoles: ["admin"], targetId: "b", role: "admin" }).ok).toBe(false);
    expect(canChangeRole({ actorId: "a", actorRoles: ["super_admin"], targetId: "a", role: "admin" }).ok).toBe(false);
    expect(canChangeRole({ actorId: "a", actorRoles: ["super_admin"], targetId: "b", role: "super_admin" }).ok).toBe(false);
    expect(canChangeRole({ actorId: "a", actorRoles: ["student"], targetId: "b", role: "admin" }).ok).toBe(false);
  });

  it("suspension rules", () => {
    expect(canSuspend({ actorId: "a", actorRoles: ["admin"], targetId: "b", targetRoles: ["student"] }).ok).toBe(true);
    expect(canSuspend({ actorId: "a", actorRoles: ["admin"], targetId: "b", targetRoles: ["admin"] }).ok).toBe(false);
    expect(canSuspend({ actorId: "a", actorRoles: ["super_admin"], targetId: "b", targetRoles: ["admin"] }).ok).toBe(true);
    expect(canSuspend({ actorId: "a", actorRoles: ["super_admin"], targetId: "b", targetRoles: ["super_admin"] }).ok).toBe(false);
    expect(canSuspend({ actorId: "a", actorRoles: ["admin"], targetId: "a", targetRoles: ["student"] }).ok).toBe(false);
    expect(canSuspend({ actorId: "a", actorRoles: ["student"], targetId: "b", targetRoles: ["student"] }).ok).toBe(false);
  });
});

describe("safeRedirectPath", () => {
  it("allows local paths and blocks open redirects", () => {
    expect(safeRedirectPath("/dashboard/reading")).toBe("/dashboard/reading");
    expect(safeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(safeRedirectPath(null, "/x")).toBe("/x");
  });
});

describe("levels", () => {
  it("matches the SQL curve", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(149)).toBe(1);
    expect(levelForXp(150)).toBe(2);
    expect(levelForXp(450)).toBe(3);
    expect(xpForLevel(3)).toBe(450);
    expect(levelProgress(300)).toEqual({ level: 2, current: 150, needed: 300, pct: 50 });
  });
});

describe("plans", () => {
  it("orders plan tiers", () => {
    expect(planAtLeast("premium", "pro")).toBe(true);
    expect(planAtLeast("free", "pro")).toBe(false);
  });
});
