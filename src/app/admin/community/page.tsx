import type { Metadata } from "next";
import Link from "next/link";
import { Flag, MessagesSquare } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { categoryById } from "@/config/community";
import { CommentModeration, PostModeration } from "@/components/admin/community-controls";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { formatRelative } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Community moderation" };

type ReportRow = {
  id: string;
  reason: string;
  created_at: string;
  post_id: string | null;
  comment_id: string | null;
  reporter: { full_name: string | null; email: string } | null;
};

export default async function AdminCommunityPage({ searchParams }: PageProps<"/admin/community">) {
  await requireAdminViewer();
  const sp = await searchParams;
  const filter = sp.filter === "hidden" ? "hidden" : "all";
  const supabase = await createClient();

  const [{ data: reports }, postsRes] = await Promise.all([
    supabase
      .from("community_reports")
      .select("id, reason, created_at, post_id, comment_id, reporter:profiles!community_reports_reporter_id_fkey(full_name, email)")
      .is("resolved_at", null)
      .order("created_at", { ascending: false })
      .limit(200),
    (() => {
      let q = supabase
        .from("community_posts")
        .select("id, title, category, status, is_pinned, created_at, author:profiles!community_posts_user_id_fkey(full_name, email)")
        .order("created_at", { ascending: false })
        .limit(60);
      if (filter === "hidden") q = q.eq("status", "hidden");
      return q;
    })(),
  ]);

  const open = (reports ?? []) as unknown as ReportRow[];
  const postIds = [...new Set(open.map((r) => r.post_id).filter(Boolean))] as string[];
  const commentIds = [...new Set(open.map((r) => r.comment_id).filter(Boolean))] as string[];
  const [{ data: reportedPosts }, { data: reportedComments }] = await Promise.all([
    postIds.length
      ? supabase.from("community_posts").select("id, title, body, status, is_pinned, author:profiles!community_posts_user_id_fkey(full_name, email)").in("id", postIds)
      : Promise.resolve({ data: [] }),
    commentIds.length
      ? supabase.from("community_comments").select("id, post_id, body, status, author:profiles!community_comments_user_id_fkey(full_name, email)").in("id", commentIds)
      : Promise.resolve({ data: [] }),
  ]);
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  const reportsFor = (key: "post_id" | "comment_id", id: string) => open.filter((r) => r[key] === id);
  const posts = (postsRes.data ?? []) as unknown as { id: string; title: string; category: string; status: string; is_pinned: boolean; created_at: string; author: { full_name: string | null; email: string } | null }[];

  return (
    <div className="space-y-8">
      <PageHeader title="Community moderation" description="Review reports, hide or restore content and pin helpful posts. Every action is recorded in the audit log." />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Flag className="size-4 text-danger" /> Open reports <Badge variant={open.length ? "danger" : "neutral"}>{open.length}</Badge></h2>
        {open.length === 0 ? (
          <EmptyState icon={Flag} title="No open reports" description="Reported posts and comments will appear here." />
        ) : (
          <div className="space-y-3">
            {(reportedPosts ?? []).map((p) => {
              const rs = reportsFor("post_id", p.id as string);
              const author = one(p.author as never) as { full_name: string | null; email: string } | null;
              return (
                <Card key={p.id as string} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant="neutral">Post</Badge>
                    {p.status === "hidden" && <Badge variant="warning">Hidden</Badge>}
                    <span className="text-muted-foreground">by {author?.full_name || "—"} ({author?.email})</span>
                  </div>
                  <Link href={`/dashboard/community/${p.id}`} className="block font-semibold hover:underline">{p.title as string}</Link>
                  <p className="line-clamp-3 text-sm text-muted-foreground">{p.body as string}</p>
                  <ReportList reports={rs} />
                  <PostModeration postId={p.id as string} status={p.status as string} pinned={Boolean(p.is_pinned)} hasReports />
                </Card>
              );
            })}
            {(reportedComments ?? []).map((c) => {
              const rs = reportsFor("comment_id", c.id as string);
              const author = one(c.author as never) as { full_name: string | null; email: string } | null;
              return (
                <Card key={c.id as string} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant="neutral">Comment</Badge>
                    {c.status === "hidden" && <Badge variant="warning">Hidden</Badge>}
                    <span className="text-muted-foreground">by {author?.full_name || "—"} ({author?.email})</span>
                    <Link href={`/dashboard/community/${c.post_id}#comments`} className="text-primary hover:underline">View post</Link>
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{c.body as string}</p>
                  <ReportList reports={rs} />
                  <CommentModeration commentId={c.id as string} status={c.status as string} hasReports />
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><MessagesSquare className="size-4 text-primary" /> Posts</h2>
          <div className="inline-flex rounded-lg border border-border p-0.5 text-sm">
            {[{ id: "all", label: "Latest" }, { id: "hidden", label: "Hidden" }].map((f) => (
              <Link key={f.id} href={f.id === "all" ? "/admin/community" : "/admin/community?filter=hidden"} className={cn("rounded-md px-3 py-1", filter === f.id ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground")}>
                {f.label}
              </Link>
            ))}
          </div>
        </div>
        {posts.length === 0 ? (
          <EmptyState icon={MessagesSquare} title={filter === "hidden" ? "No hidden posts" : "No posts yet"} />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-surface-2 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Post</th>
                  <th className="px-4 py-2.5 font-medium">Author</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((p) => {
                  const author = one(p.author as never) as { full_name: string | null; email: string } | null;
                  return (
                    <tr key={p.id} className="border-t border-border align-top">
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/community/${p.id}`} className="font-medium hover:underline">{p.title}</Link>
                        <p className="text-xs text-muted-foreground">{categoryById(p.category)?.label} · {formatRelative(p.created_at)}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{author?.full_name || "—"}<br /><span className="text-xs">{author?.email}</span></td>
                      <td className="px-4 py-3">
                        <Badge variant={p.status === "hidden" ? "warning" : "success"}>{p.status}</Badge>
                        {p.is_pinned && <Badge className="ml-1">pinned</Badge>}
                      </td>
                      <td className="px-4 py-3"><PostModeration postId={p.id} status={p.status} pinned={p.is_pinned} hasReports={false} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function ReportList({ reports }: { reports: ReportRow[] }) {
  return (
    <ul className="space-y-1.5 rounded-lg bg-danger-soft/40 p-3 text-sm">
      {reports.map((r) => {
        const who = Array.isArray(r.reporter) ? r.reporter[0] : r.reporter;
        return (
          <li key={r.id}>
            <span className="font-medium">“{r.reason}”</span>
            <span className="text-muted-foreground"> — {who?.full_name || who?.email || "user"}, {formatRelative(r.created_at)}</span>
          </li>
        );
      })}
    </ul>
  );
}
