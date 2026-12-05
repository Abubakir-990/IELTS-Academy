import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, FileText, LineChart, Map as MapIcon, Mail, PenLine, PieChart, Table2, Workflow } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { formatBand, formatDate } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { TASK_TYPE_LABELS } from "@/config/writing";

export const metadata: Metadata = { title: "Writing" };

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  line_graph: LineChart,
  bar_chart: BarChart3,
  pie_chart: PieChart,
  table: Table2,
  map: MapIcon,
  process: Workflow,
  formal_letter: Mail,
  semi_formal_letter: Mail,
  informal_letter: Mail,
};

const STATUS_LABEL: Record<string, { label: string; variant: "neutral" | "warning" | "success" | "danger" | "default" }> = {
  draft: { label: "Draft", variant: "neutral" },
  submitted: { label: "Awaiting evaluation", variant: "warning" },
  evaluating: { label: "Evaluating", variant: "warning" },
  evaluated: { label: "Evaluated", variant: "success" },
  failed: { label: "Evaluation failed", variant: "danger" },
};

export default async function WritingPage({ searchParams }: PageProps<"/dashboard/writing">) {
  const viewer = await requireOnboardedViewer();
  const sp = await searchParams;
  const task = sp.task === "1" || sp.task === "2" ? Number(sp.task) : null;
  const supabase = await createClient();
  let query = supabase
    .from("writing_prompts")
    .select("id, task_number, task_type, title, difficulty, time_minutes")
    .eq("status", "published")
    .eq("exam_track", viewer.profile.exam_track)
    .order("task_number")
    .order("created_at");
  if (task) query = query.eq("task_number", task);
  const [{ data: prompts }, { data: subs }] = await Promise.all([
    query,
    supabase
      .from("writing_submissions")
      .select("id, prompt_id, status, word_count, submitted_at, updated_at, attempt_id, writing_prompts(title, task_number), writing_evaluations(overall_band)")
      .eq("user_id", viewer.user.id)
      .order("updated_at", { ascending: false })
      .limit(15),
  ]);
  const lastByPrompt = new Map<string, { status: string; band: number | null }>();
  for (const s of subs ?? []) {
    if (s.attempt_id || lastByPrompt.has(s.prompt_id)) continue;
    const ev = (Array.isArray(s.writing_evaluations) ? s.writing_evaluations[0] : s.writing_evaluations) as { overall_band: number } | null;
    lastByPrompt.set(s.prompt_id, { status: s.status, band: ev ? Number(ev.overall_band) : null });
  }
  const isGeneral = viewer.profile.exam_track === "general";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Writing"
        title="Writing practice"
        description={`${isGeneral ? "General Training" : "Academic"} Task 1 and Task 2 prompts with a timer, autosave and AI feedback on all four official criteria. AI bands are unofficial estimates.`}
      />

      <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm w-fit" role="tablist" aria-label="Filter by task">
        {[
          { label: "All tasks", value: null },
          { label: isGeneral ? "Task 1 · Letters" : "Task 1 · Reports", value: 1 },
          { label: "Task 2 · Essays", value: 2 },
        ].map((f) => (
          <Link
            key={f.label}
            href={f.value ? `?task=${f.value}` : "?"}
            role="tab"
            aria-selected={task === f.value}
            className={cn("rounded-md px-3 py-1.5", task === f.value ? "bg-surface shadow-xs font-medium" : "text-muted-foreground hover:text-foreground")}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {!prompts?.length ? (
        <EmptyState icon={PenLine} title="No writing tasks yet" description="New prompts will appear here when they're published." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {prompts.map((p) => {
            const Icon = TYPE_ICONS[p.task_type] ?? FileText;
            const last = lastByPrompt.get(p.id);
            return (
              <Link key={p.id} href={`/dashboard/writing/${p.id}`} className="group">
                <Card className="flex h-full flex-col p-5 transition-colors group-hover:border-primary/50">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Icon className="size-4.5" />
                    </span>
                    <Badge variant="neutral">Task {p.task_number}</Badge>
                  </div>
                  <h3 className="mt-3 font-semibold group-hover:text-primary">{p.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{TASK_TYPE_LABELS[p.task_type] ?? p.task_type}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-xs text-muted-foreground">
                    <span>{p.time_minutes} min</span>
                    <span aria-hidden>·</span>
                    <span className="capitalize">{p.difficulty}</span>
                    {last && (
                      <Badge variant={STATUS_LABEL[last.status]?.variant ?? "neutral"} className="ml-auto">
                        {last.band !== null ? `Band ${formatBand(last.band)}` : STATUS_LABEL[last.status]?.label}
                      </Badge>
                    )}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Your recent writing</h2>
        {!subs?.length ? (
          <p className="text-sm text-muted-foreground">Nothing yet. Pick a task above to write your first response.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-surface-2 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Task</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Words</th>
                  <th className="px-4 py-2.5 font-medium">Updated</th>
                  <th className="px-4 py-2.5 font-medium">Band</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {subs.map((s) => {
                  const p = (Array.isArray(s.writing_prompts) ? s.writing_prompts[0] : s.writing_prompts) as { title: string; task_number: number } | null;
                  const ev = (Array.isArray(s.writing_evaluations) ? s.writing_evaluations[0] : s.writing_evaluations) as { overall_band: number } | null;
                  const st = STATUS_LABEL[s.status] ?? { label: s.status, variant: "neutral" as const };
                  const href = s.status === "draft" && !s.attempt_id ? `/dashboard/writing/${s.prompt_id}` : `/dashboard/writing/submissions/${s.id}`;
                  return (
                    <tr key={s.id} className="border-t border-border">
                      <td className="px-4 py-2.5">
                        Task {p?.task_number}: {p?.title}
                        {s.attempt_id && <span className="ml-2 text-xs text-muted-foreground">(mock exam)</span>}
                      </td>
                      <td className="px-4 py-2.5"><Badge variant={st.variant}>{st.label}</Badge></td>
                      <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{s.word_count}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{formatDate(s.submitted_at ?? s.updated_at)}</td>
                      <td className="px-4 py-2.5 font-medium tabular-nums">{ev ? formatBand(Number(ev.overall_band)) : "—"}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Link href={href} className="text-primary hover:underline">{s.status === "draft" ? "Continue" : "View"}</Link>
                      </td>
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
