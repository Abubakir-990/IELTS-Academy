import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { Input, NativeSelect } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Users" };
const PAGE = 25;

/** Strip characters that have meaning inside PostgREST filters. */
function cleanSearch(q: string): string {
  return q.replace(/[%,()*\\:"']/g, " ").trim().slice(0, 80);
}

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requireAdminViewer();
  const sp = await searchParams;
  const q = cleanSearch(typeof sp.q === "string" ? sp.q : "");
  const filter = typeof sp.filter === "string" ? sp.filter : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();

  let query = supabase
    .from("profiles")
    .select("id, full_name, email, exam_track, target_band, is_suspended, created_at, last_active_date, level, user_roles!user_roles_user_id_fkey(role), subscriptions!subscriptions_user_id_fkey(plan, status)", { count: "exact" });
  if (q) query = query.or(`email.ilike.%${q}%,full_name.ilike.%${q}%`);
  if (filter === "suspended") query = query.eq("is_suspended", true);
  if (filter === "admins") {
    const { data: adminIds } = await supabase.from("user_roles").select("user_id").in("role", ["admin", "super_admin"]);
    query = query.in("id", (adminIds ?? []).map((r) => r.user_id as string).concat("00000000-0000-0000-0000-000000000000"));
  }
  const { data: users, count } = await query.order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(filter !== "all" ? { filter } : {}), page: String(p) })}`;

  return (
    <div className="space-y-5">
      <PageHeader title="Users" description={`${count ?? 0} matching account${count === 1 ? "" : "s"}.`} />
      <form className="flex flex-wrap gap-2" action="/admin/users">
        <Input name="q" defaultValue={q} placeholder="Search name or email" className="max-w-xs" aria-label="Search users" />
        <NativeSelect name="filter" defaultValue={filter} className="w-40" aria-label="Filter">
          <option value="all">All users</option>
          <option value="admins">Admins</option>
          <option value="suspended">Suspended</option>
        </NativeSelect>
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      {!users?.length ? (
        <EmptyState icon={Users} title="No users found" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">User</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Plan</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Track</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Last active</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((u) => {
                const roles = ((u.user_roles ?? []) as { role: string }[]).map((r) => r.role);
                const sub = (Array.isArray(u.subscriptions) ? u.subscriptions[0] : u.subscriptions) as { plan: string } | null;
                return (
                  <tr key={u.id} className="hover:bg-muted/40">
                    <td className="px-4 py-2.5">
                      <Link href={`/admin/users/${u.id}`} className="font-medium hover:text-primary">{u.full_name || "—"}</Link>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                      <div className="mt-1 flex gap-1">
                        {roles.includes("super_admin") && <Badge>Super admin</Badge>}
                        {roles.includes("admin") && <Badge>Admin</Badge>}
                        {u.is_suspended && <Badge variant="danger">Suspended</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 capitalize">{sub?.plan ?? "free"}</td>
                    <td className="px-4 py-2.5 capitalize text-muted-foreground">{u.exam_track}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{u.last_active_date ? formatDate(u.last_active_date) : "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{formatDate(u.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
          {page > 1 ? <Link href={qs(page - 1)} className="text-primary hover:underline">← Previous</Link> : <span />}
          <span className="text-muted-foreground">Page {page} of {pages}</span>
          {page < pages ? <Link href={qs(page + 1)} className="text-primary hover:underline">Next →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
