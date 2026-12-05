import type { Metadata } from "next";
import Link from "next/link";
import { FileStack, Plus } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Tests" };

const STATUS_VARIANT = { draft: "neutral", published: "success", archived: "outline" } as const;

export default async function AdminTestsPage({ searchParams }: PageProps<"/admin/tests">) {
  await requireAdminViewer();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && ["draft", "published", "archived"].includes(sp.status) ? sp.status : null;
  const supabase = await createClient();
  let q = supabase.from("mock_tests").select("id, slug, title, test_type, exam_track, status, min_plan, updated_at, test_sections(id)");
  if (status) q = q.eq("status", status);
  const { data: tests } = await q.order("updated_at", { ascending: false });
  const ids = (tests ?? []).map((t) => t.id as string);
  const { data: attempts } = ids.length ? await supabase.from("test_attempts").select("test_id").in("test_id", ids) : { data: [] };
  const attemptCount = new Map<string, number>();
  for (const a of attempts ?? []) attemptCount.set(a.test_id, (attemptCount.get(a.test_id) ?? 0) + 1);

  return (
    <div className="space-y-5">
      <PageHeader title="Tests" description="Listening, reading, writing and full mock tests." actions={<Button asChild><Link href="/admin/tests/new"><Plus /> New test</Link></Button>} />
      <nav className="flex gap-1" aria-label="Filter by status">
        {[null, "published", "draft", "archived"].map((s) => (
          <Link key={s ?? "all"} href={s ? `/admin/tests?status=${s}` : "/admin/tests"} aria-current={status === s ? "page" : undefined} className={status === s ? "rounded-lg bg-primary-soft px-3 py-1.5 text-sm font-medium capitalize text-primary" : "rounded-lg px-3 py-1.5 text-sm capitalize text-muted-foreground hover:bg-muted"}>
            {s ?? "All"}
          </Link>
        ))}
      </nav>
      {!tests?.length ? (
        <EmptyState icon={FileStack} title="No tests" description="Create a test, add sections, then publish it." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Test</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Sections</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Attempts</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tests.map((t) => (
                <tr key={t.id} className="hover:bg-muted/40">
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/tests/${t.id}`} className="font-medium hover:text-primary">{t.title}</Link>
                    <p className="font-mono text-xs text-muted-foreground">{t.slug}</p>
                  </td>
                  <td className="px-4 py-2.5 capitalize">{t.test_type}<span className="text-muted-foreground"> · {t.exam_track}</span></td>
                  <td className="px-4 py-2.5 tabular-nums">{(t.test_sections as unknown[]).length}</td>
                  <td className="px-4 py-2.5 tabular-nums">{attemptCount.get(t.id) ?? 0}</td>
                  <td className="px-4 py-2.5"><Badge variant={STATUS_VARIANT[t.status as keyof typeof STATUS_VARIANT]} className="capitalize">{t.status}</Badge>{t.min_plan !== "free" && <Badge variant="outline" className="ml-1 capitalize">{t.min_plan}</Badge>}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{formatDate(t.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
