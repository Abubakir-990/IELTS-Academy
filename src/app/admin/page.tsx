import type { Metadata } from "next";
import Link from "next/link";
import { Activity, AlertTriangle, Bot, ClipboardCheck, Inbox, Mic, PenLine, UserPlus, Users } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { StatCard, SectionCard } from "@/components/dashboard/widgets";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { formatBand, formatDate, formatRelative } from "@/lib/utils/format";
import { isAiConfigured, isServiceRoleConfigured } from "@/lib/server-env";

export const metadata: Metadata = { title: "Overview" };

interface Stats {
  total_users: number;
  active_users_7d: number;
  registrations_30d: number;
  test_attempts: number;
  avg_overall_band: number | null;
  writing_submissions: number;
  speaking_sessions: number;
  ai_requests_30d: number;
  ai_errors_30d: number;
  ai_tokens_30d: number;
  suspended_users: number;
}

export default async function AdminOverviewPage() {
  await requireAdminViewer();
  const supabase = await createClient();
  const [{ data: stats, error }, { data: recentUsers }, { count: openMessages }, { data: audit }] = await Promise.all([
    supabase.rpc("admin_platform_stats"),
    supabase.from("profiles").select("id, full_name, email, created_at, exam_track").order("created_at", { ascending: false }).limit(8),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("handled", false),
    supabase.from("admin_audit_log").select("id, action, target_type, created_at, profiles(full_name)").order("created_at", { ascending: false }).limit(8),
  ]);
  const s = (stats ?? null) as Stats | null;
  const errorRate = s && s.ai_requests_30d ? Math.round((s.ai_errors_30d / s.ai_requests_30d) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin" title="Platform overview" description="Live figures from the database. Nothing here is estimated or sample data." />
      {(!isAiConfigured() || !isServiceRoleConfigured()) && (
        <Alert variant="warning" title="Configuration incomplete">
          {!isServiceRoleConfigured() && "SUPABASE_SECRET_KEY is missing, so server-side writes will fail. "}
          {!isAiConfigured() && "GEMINI_API_KEY is missing, so AI features (evaluation, tutor, examiner) are disabled for students."}
        </Alert>
      )}
      {error || !s ? (
        <Alert variant="danger" title="Could not load statistics">Check the database connection and that migrations have been applied.</Alert>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total users" value={s.total_users.toLocaleString()} icon={Users} hint={`${s.suspended_users} suspended`} />
          <StatCard label="Active (7 days)" value={s.active_users_7d.toLocaleString()} icon={Activity} hint="Users with recorded study activity" />
          <StatCard label="New (30 days)" value={s.registrations_30d.toLocaleString()} icon={UserPlus} />
          <StatCard label="Submitted tests" value={s.test_attempts.toLocaleString()} icon={ClipboardCheck} hint={`Average overall ${formatBand(s.avg_overall_band === null ? null : Number(s.avg_overall_band))}`} />
          <StatCard label="Writing submissions" value={s.writing_submissions.toLocaleString()} icon={PenLine} />
          <StatCard label="Speaking sessions" value={s.speaking_sessions.toLocaleString()} icon={Mic} />
          <StatCard label="AI requests (30 days)" value={s.ai_requests_30d.toLocaleString()} icon={Bot} hint={`${Number(s.ai_tokens_30d).toLocaleString()} tokens`} />
          <StatCard label="AI error rate (30 days)" value={`${errorRate}%`} icon={AlertTriangle} hint={`${s.ai_errors_30d} failed requests`} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Newest users" className="lg:col-span-2" action={<Link href="/admin/users" className="text-sm text-primary hover:underline">All users</Link>}>
          {!recentUsers?.length ? (
            <EmptyState icon={Users} title="No users yet" />
          ) : (
            <ul className="divide-y divide-border">
              {recentUsers.map((u) => (
                <li key={u.id}>
                  <Link href={`/admin/users/${u.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-primary">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{u.full_name || "—"}</p>
                      <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{formatDate(u.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
        <div className="space-y-4">
          <SectionCard title="Inbox">
            <Link href="/admin/messages" className="flex items-center justify-between rounded-lg border border-border p-3 hover:border-primary/50">
              <span className="flex items-center gap-2 text-sm"><Inbox className="size-4 text-muted-foreground" /> Open contact messages</span>
              <Badge variant={openMessages ? "warning" : "neutral"}>{openMessages ?? 0}</Badge>
            </Link>
          </SectionCard>
          <SectionCard title="Recent admin activity" action={<Link href="/admin/audit" className="text-sm text-primary hover:underline">Audit log</Link>}>
            {!audit?.length ? (
              <p className="text-sm text-muted-foreground">No admin actions yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {audit.map((a) => {
                  const actor = (Array.isArray(a.profiles) ? a.profiles[0] : a.profiles) as { full_name: string } | null;
                  return (
                    <li key={a.id} className="flex justify-between gap-2">
                      <span className="truncate"><span className="font-mono text-xs">{a.action}</span> <span className="text-muted-foreground">· {actor?.full_name || "system"}</span></span>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatRelative(a.created_at)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
