import type { Metadata } from "next";
import { CalendarCheck, Sparkles } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getUserTimezone, localDate } from "@/services/gamification";
import { TaskList } from "@/components/dashboard/task-list";
import { RegeneratePlanButton, RescheduleButton } from "@/components/dashboard/plan-buttons";
import { Card } from "@/components/ui/card";
import { Alert, Badge, EmptyState, PageHeader, ProgressBar } from "@/components/ui/misc";
import type { TaskRow } from "@/features/dashboard/data";
import type { WeeklyGoal } from "@/features/study-plans/generator";

export const metadata: Metadata = { title: "Study plan" };

function formatDay(iso: string, today: string) {
  if (iso === today) return "Today";
  const d = new Date(`${iso}T00:00:00Z`);
  const t = new Date(`${today}T00:00:00Z`);
  const diff = Math.round((d.getTime() - t.getTime()) / 86_400_000);
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
}

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export default async function StudyPlanPage({ searchParams }: PageProps<"/dashboard/study-plan">) {
  const sp = await searchParams;
  const showAll = sp.view === "all";
  const viewer = await requireOnboardedViewer();
  const supabase = await createClient();
  const today = localDate(await getUserTimezone(viewer.user.id));
  const { data: plan } = await supabase
    .from("study_plans")
    .select("id, start_date, end_date, summary, coach_note, weekly_goals, generated_by, created_at")
    .eq("user_id", viewer.user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!plan) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Plan" title="Study plan" />
        <EmptyState
          icon={CalendarCheck}
          title="No active study plan"
          description="We build your plan from your exam date, target band, daily study time and your results so far."
          action={<RegeneratePlanButton label="Create my plan" />}
        />
      </div>
    );
  }

  const { data: rows } = await supabase
    .from("study_plan_tasks")
    .select("id, title, description, skill, duration_minutes, href, status, scheduled_date")
    .eq("plan_id", plan.id)
    .order("scheduled_date")
    .order("sort_order");
  const tasks = (rows ?? []) as TaskRow[];
  const completed = tasks.filter((t) => t.status === "completed").length;
  const overdue = tasks.filter((t) => t.status === "pending" && t.scheduled_date < today);
  const doneMinutes = tasks.filter((t) => t.status === "completed").reduce((s, t) => s + t.duration_minutes, 0);
  const totalMinutes = tasks.reduce((s, t) => s + t.duration_minutes, 0);
  const weeks = (plan.weekly_goals ?? []) as WeeklyGoal[];

  const visible = showAll ? tasks : tasks.filter((t) => t.scheduled_date >= today).slice(0, 60);
  const byDay = new Map<string, TaskRow[]>();
  for (const t of visible) byDay.set(t.scheduled_date, [...(byDay.get(t.scheduled_date) ?? []), t]);
  const days = [...byDay.entries()].slice(0, showAll ? undefined : 14);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Plan"
        title="Study plan"
        description={plan.summary ?? undefined}
        actions={
          <>
            {overdue.length > 0 && <RescheduleButton />}
            <RegeneratePlanButton variant="secondary" />
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Tasks completed</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{completed}<span className="text-base font-normal text-muted-foreground">/{tasks.length}</span></p>
          <ProgressBar value={completed} max={Math.max(tasks.length, 1)} className="mt-3" label="Plan completion" />
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Study time completed</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{Math.round(doneMinutes / 60 * 10) / 10}h<span className="text-base font-normal text-muted-foreground"> of {Math.round(totalMinutes / 60)}h</span></p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Plan dates</p>
          <p className="mt-1 text-lg font-semibold">{shortDate(plan.start_date)} – {shortDate(plan.end_date)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{plan.generated_by === "ai" ? "Rules-based schedule with an AI coach note" : "Rules-based schedule"}</p>
        </Card>
      </div>

      {overdue.length > 0 && (
        <Alert variant="warning" title={`${overdue.length} missed task${overdue.length === 1 ? "" : "s"}`}>
          Use &ldquo;Reschedule missed&rdquo; to spread them over the next few days.
        </Alert>
      )}

      {plan.coach_note && (
        <Card className="flex gap-3 p-5">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-medium">Coach note <Badge variant="neutral" className="ml-1">AI</Badge></p>
            <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{plan.coach_note}</p>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{showAll ? "All tasks" : "Upcoming"}</h2>
            <a href={showAll ? "/dashboard/study-plan" : "/dashboard/study-plan?view=all"} className="text-sm text-primary hover:underline">
              {showAll ? "Show upcoming only" : "Show all days"}
            </a>
          </div>
          {days.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No upcoming tasks. Regenerate your plan to continue.</p>
          ) : (
            days.map(([date, list]) => (
              <div key={date} className="space-y-2">
                <h3 className={date === today ? "text-sm font-semibold text-primary" : date < today ? "text-sm font-medium text-muted-foreground" : "text-sm font-medium"}>
                  {formatDay(date, today)}
                  <span className="ml-2 font-normal text-muted-foreground">{list.reduce((s, t) => s + t.duration_minutes, 0)} min</span>
                </h3>
                <TaskList tasks={list} />
              </div>
            ))
          )}
        </section>

        <aside className="space-y-3">
          <h2 className="font-semibold">Weekly goals</h2>
          {weeks.map((w) => {
            const end = new Date(`${w.startDate}T00:00:00Z`);
            end.setUTCDate(end.getUTCDate() + 6);
            const current = today >= w.startDate && today <= end.toISOString().slice(0, 10);
            return (
              <Card key={w.week} className={current ? "border-primary/50 p-4" : "p-4"}>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Week {w.week}{current ? " · this week" : ""}</p>
                  <span className="text-xs text-muted-foreground">{w.targetMinutes} min</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">{w.focus.map((f) => <Badge key={f} variant="outline" className="capitalize">{f}</Badge>)}</div>
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-sm text-muted-foreground">{w.goals.map((g, i) => <li key={i}>{g}</li>)}</ul>
              </Card>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
