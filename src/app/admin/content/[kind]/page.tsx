import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Library, Plus } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { CONTENT_KINDS, isContentKind } from "@/config/admin";
import { TASK_TYPE_LABELS } from "@/config/writing";
import { ContentRowActions } from "@/components/admin/content-forms";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/form-controls";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Content" };

const SELECT = {
  writing: "id, title, exam_track, task_number, task_type, status",
  speaking: "id, topic, part, status",
  vocabulary: "id, word, part_of_speech, topic, level, status",
  grammar: "id, title, slug, level, topic, status",
} as const;
const SEARCH = { writing: "title", speaking: "topic", vocabulary: "word", grammar: "title" } as const;
const ORDER = { writing: "task_number", speaking: "part", vocabulary: "word", grammar: "sort_order" } as const;

type Row = { id: string; status: "draft" | "published" | "archived"; [k: string]: unknown };

function describe(kind: string, r: Row): { title: string; meta: string } {
  switch (kind) {
    case "writing":
      return { title: String(r.title), meta: `Task ${r.task_number} · ${TASK_TYPE_LABELS[String(r.task_type)] ?? r.task_type} · ${r.exam_track}` };
    case "speaking":
      return { title: String(r.topic), meta: `Part ${r.part}` };
    case "vocabulary":
      return { title: String(r.word), meta: `${r.part_of_speech ?? "—"} · ${r.topic} · ${r.level}` };
    default:
      return { title: String(r.title), meta: `${r.level} · ${r.topic} · ${r.slug}` };
  }
}

export default async function AdminContentPage({ params, searchParams }: PageProps<"/admin/content/[kind]">) {
  const { kind } = await params;
  if (!isContentKind(kind)) notFound();
  await requireAdminViewer();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").replace(/[%,()*\\]/g, " ").trim().slice(0, 80);
  const status = typeof sp.status === "string" && ["draft", "published", "archived"].includes(sp.status) ? sp.status : "";
  const supabase = await createClient();
  let query = supabase.from(CONTENT_KINDS[kind].table).select(SELECT[kind]);
  if (q) query = query.ilike(SEARCH[kind], `%${q}%`);
  if (status) query = query.eq("status", status);
  const { data } = await query.order(ORDER[kind]).limit(300);
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Content"
        description="All learning content must be original to IELTS Academy."
        actions={<Button asChild><Link href={`/admin/content/${kind}/new`}><Plus /> New {CONTENT_KINDS[kind].singular}</Link></Button>}
      />
      <nav className="flex flex-wrap gap-1 border-b border-border" aria-label="Content type">
        {(Object.keys(CONTENT_KINDS) as (keyof typeof CONTENT_KINDS)[]).map((k) => (
          <Link key={k} href={`/admin/content/${k}`} aria-current={k === kind ? "page" : undefined} className={cn("-mb-px border-b-2 px-3 py-2 text-sm", k === kind ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {CONTENT_KINDS[k].label}
          </Link>
        ))}
      </nav>
      <form className="flex flex-wrap gap-2" action={`/admin/content/${kind}`}>
        <Input name="q" defaultValue={q} placeholder="Search" className="max-w-xs" aria-label="Search" />
        <NativeSelect name="status" defaultValue={status} className="w-40" aria-label="Status">
          <option value="">Any status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </NativeSelect>
        <Button type="submit" variant="secondary">Filter</Button>
      </form>
      {!rows.length ? (
        <EmptyState icon={Library} title="Nothing here yet" />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
          {rows.map((r) => {
            const d = describe(kind, r);
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/content/${kind}/${r.id}`} className="font-medium hover:text-primary">{d.title}</Link>
                  <p className="text-xs capitalize text-muted-foreground">{d.meta}</p>
                </div>
                <Badge variant={r.status === "published" ? "success" : r.status === "draft" ? "neutral" : "outline"} className="capitalize">{r.status}</Badge>
                <ContentRowActions kind={kind} id={r.id} status={r.status} />
              </li>
            );
          })}
        </ul>
      )}
      {rows.length === 300 && <p className="text-xs text-muted-foreground">Showing the first 300 items. Use search to narrow the list.</p>}
    </div>
  );
}
