import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { canChangeRole, canSuspend } from "@/lib/auth/permissions";
import { AdminRoleControl, PlanControl, SuspendControl } from "@/components/admin/user-controls";
import { SectionCard } from "@/components/dashboard/widgets";
import { Alert, Badge } from "@/components/ui/misc";
import { formatBand, formatDate } from "@/lib/utils/format";
import type { AppRole } from "@/types/domain";

export const metadata: Metadata = { title: "User" };

export default async function AdminUserPage({ params }: PageProps<"/admin/users/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const viewer = await requireAdminViewer();
  const supabase = await createClient();
  const [{ data: u }, { data: roleRows }, { data: sub }, attempts, writing, speaking, { data: records }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("user_roles").select("role, created_at").eq("user_id", id),
    supabase.from("subscriptions").select("plan, status, provider, current_period_end, updated_at").eq("user_id", id).maybeSingle(),
    supabase.from("test_attempts").select("id", { count: "exact", head: true }).eq("user_id", id).eq("status", "submitted"),
    supabase.from("writing_submissions").select("id", { count: "exact", head: true }).eq("user_id", id).neq("status", "draft"),
    supabase.from("speaking_sessions").select("id", { count: "exact", head: true }).eq("user_id", id).neq("status", "in_progress"),
    supabase.from("progress_records").select("id, skill, band, source_type, recorded_at").eq("user_id", id).order("recorded_at", { ascending: false }).limit(10),
  ]);
  if (!u) notFound();
  const roles = ((roleRows ?? []) as { role: AppRole }[]).map((r) => r.role);
  const suspendCheck = canSuspend({ actorId: viewer.user.id, actorRoles: viewer.roles, targetId: id, targetRoles: roles });
  const roleCheck = canChangeRole({ actorId: viewer.user.id, actorRoles: viewer.roles, targetId: id, role: "admin" });

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/admin/users" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Users</Link>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{u.full_name || "Unnamed user"}</h1>
        <p className="text-sm text-muted-foreground">{u.email}</p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {roles.map((r) => <Badge key={r} variant={r === "student" ? "neutral" : "default"}>{r.replace("_", " ")}</Badge>)}
          {u.is_suspended && <Badge variant="danger">Suspended</Badge>}
        </div>
      </header>
      {u.is_suspended && u.suspended_reason && <Alert variant="danger" title="Suspended">{u.suspended_reason}</Alert>}

      <div className="grid gap-4 md:grid-cols-2">
        <SectionCard title="Profile">
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Exam</dt><dd className="capitalize">{u.exam_track}</dd>
            <dt className="text-muted-foreground">Target band</dt><dd>{formatBand(u.target_band === null ? null : Number(u.target_band))}</dd>
            <dt className="text-muted-foreground">Exam date</dt><dd>{u.exam_date ? formatDate(u.exam_date) : "—"}</dd>
            <dt className="text-muted-foreground">Level / XP</dt><dd>{u.level} · {u.xp.toLocaleString()} XP</dd>
            <dt className="text-muted-foreground">Streak</dt><dd>{u.current_streak} (best {u.longest_streak})</dd>
            <dt className="text-muted-foreground">Onboarded</dt><dd>{u.onboarding_completed ? "Yes" : "No"}</dd>
            <dt className="text-muted-foreground">Joined</dt><dd>{formatDate(u.created_at)}</dd>
            <dt className="text-muted-foreground">Last active</dt><dd>{u.last_active_date ? formatDate(u.last_active_date) : "—"}</dd>
          </dl>
        </SectionCard>
        <SectionCard title="Activity">
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Submitted tests</dt><dd>{attempts.count ?? 0}</dd>
            <dt className="text-muted-foreground">Writing tasks</dt><dd>{writing.count ?? 0}</dd>
            <dt className="text-muted-foreground">Speaking sessions</dt><dd>{speaking.count ?? 0}</dd>
          </dl>
          {!!records?.length && (
            <ul className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
              {records.map((r) => (
                <li key={r.id} className="flex justify-between">
                  <span className="capitalize">{r.source_type.replace("_", " ")} · {r.skill}</span>
                  <span>{r.band !== null ? `Band ${Number(r.band).toFixed(1)} · ` : ""}{formatDate(r.recorded_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Subscription" description="Online payments are not connected. Plans are assigned manually here and logged.">
        <p className="mb-3 text-sm text-muted-foreground">
          Current: <span className="font-medium capitalize text-foreground">{sub?.plan ?? "free"}</span> · {sub?.status ?? "active"}
          {sub?.provider ? ` · ${sub.provider}` : ""}
          {sub?.current_period_end ? ` · until ${formatDate(sub.current_period_end)}` : ""}
        </p>
        <PlanControl userId={id} plan={(sub?.plan ?? "free") as "free" | "pro" | "premium"} periodEnd={sub?.current_period_end ?? null} />
      </SectionCard>

      <div className="grid gap-4 md:grid-cols-2">
        <SectionCard title="Access">
          <SuspendControl userId={id} suspended={u.is_suspended} disabledReason={suspendCheck.ok ? undefined : suspendCheck.reason} />
        </SectionCard>
        <SectionCard title="Administrator role">
          {roles.includes("super_admin") ? (
            <p className="text-sm text-muted-foreground">Super admin. This role is managed only with the bootstrap script.</p>
          ) : roleCheck.ok ? (
            <AdminRoleControl userId={id} isAdmin={roles.includes("admin")} />
          ) : (
            <p className="text-sm text-muted-foreground">{roleCheck.reason}</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
