import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Audit log" };
const PAGE = 50;

export default async function AdminAuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdminViewer();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  const { data, count } = await supabase
    .from("admin_audit_log")
    .select("id, action, target_type, target_id, details, created_at, actor_id, profiles(full_name, email)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  return (
    <div className="space-y-5">
      <PageHeader title="Audit log" description="Every admin change is recorded on the server with who made it and when." />
      {!data?.length ? (
        <EmptyState icon={ScrollText} title="No admin actions yet" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-left text-xs text-muted-foreground">
              <tr><th className="px-4 py-2.5 font-medium">When</th><th className="px-4 py-2.5 font-medium">Admin</th><th className="px-4 py-2.5 font-medium">Action</th><th className="px-4 py-2.5 font-medium">Target</th><th className="px-4 py-2.5 font-medium">Details</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((a) => {
                const actor = (Array.isArray(a.profiles) ? a.profiles[0] : a.profiles) as { full_name: string; email: string } | null;
                const target = a.target_type === "user" && a.target_id ? <Link href={`/admin/users/${a.target_id}`} className="text-primary hover:underline">user</Link> : a.target_type === "test" && a.target_id ? <Link href={`/admin/tests/${a.target_id}`} className="text-primary hover:underline">test</Link> : a.target_type;
                const details = a.details && Object.keys(a.details).length ? JSON.stringify(a.details) : "";
                return (
                  <tr key={a.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{new Date(a.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="px-4 py-2.5">{actor?.full_name || actor?.email || "—"}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{a.action}</td>
                    <td className="px-4 py-2.5">{target}</td>
                    <td className="max-w-xs truncate px-4 py-2.5 font-mono text-xs text-muted-foreground" title={details}>{details}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
          {page > 1 ? <Link href={`/admin/audit?page=${page - 1}`} className="text-primary hover:underline">← Newer</Link> : <span />}
          <span className="text-muted-foreground">Page {page} of {pages}</span>
          {page < pages ? <Link href={`/admin/audit?page=${page + 1}`} className="text-primary hover:underline">Older →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
