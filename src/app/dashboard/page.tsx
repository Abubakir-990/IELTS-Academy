import type { Metadata } from "next";
import Link from "next/link";
import {
  Award,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  PlayCircle,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import {
  getBandTrend,
  getContinueLearning,
  getLatestAnnouncement,
  getLearningSummary,
  getRecentResults,
  getRecommendedLessons,
  getSkillBands,
  getTodayTasks,
  getWeaknesses,
} from "@/features/dashboard/data";
import { SectionCard, SkillCard, StatCard } from "@/components/dashboard/widgets";
import { TaskList } from "@/components/dashboard/task-list";
import { ActivityBarChart, BandTrendChart } from "@/components/analytics/charts";
import { Badge, EmptyState, ProgressBar, Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { daysUntil, formatBand, formatDate, formatMinutes } from "@/lib/utils/format";
import { SKILLS } from "@/types/domain";
import { RegeneratePlanButton } from "@/components/dashboard/plan-buttons";

export const metadata: Metadata = { title: "Overview" };

function greeting() {
  const h = new Date().getUTCHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const viewer = await requireOnboardedViewer();
  const { profile } = viewer;
  const sp = await searchParams;

  const [bands, summary, trend, recent, today, cont] = await Promise.all([
    getSkillBands(profile.id),
    getLearningSummary(7),
    getBandTrend(profile.id),
    getRecentResults(profile.id),
    getTodayTasks(profile.id),
    getContinueLearning(profile.id),
  ]);
  const [{ weaknesses }, lessons, announcement] = await Promise.all([
    getWeaknesses(profile, bands.current),
    getRecommendedLessons(profile.id, profile.english_level),
    getLatestAnnouncement(),
  ]);

  const target = profile.target_band;
  const overall = bands.overall;
  const progressPct = overall !== null && target ? Math.min(100, Math.round((overall / target) * 100)) : 0;
  const examIn = daysUntil(profile.exam_date);
  const activity = summary.activity.map((d) => ({
    label: new Date(`${d.day}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short" }),
    minutes: d.minutes,
  }));
  const weekMinutes = summary.activity.reduce((s, d) => s + d.minutes, 0);
  const trendSeries = SKILLS.filter((s) => trend.some((p) => typeof p[s] === "number"));
  const doneToday = today.tasks.filter((t) => t.status === "completed").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{greeting()},</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{profile.full_name.split(" ")[0] || "there"} 👋</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {profile.exam_track === "academic" ? "IELTS Academic" : "IELTS General Training"}
            {examIn !== null && examIn >= 0 ? ` · Exam in ${examIn} day${examIn === 1 ? "" : "s"} (${formatDate(profile.exam_date)})` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="secondary">
            <Link href="/dashboard/mock-tests"><PlayCircle /> Take a mock test</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/ai-tutor"><Sparkles /> Ask Atlas</Link>
          </Button>
        </div>
      </div>

      {sp.welcome && (
        <Alert variant="success" title="Welcome to IELTS Academy!">
          Your study plan is ready below. Complete today&apos;s tasks to start your streak.
        </Alert>
      )}
      {sp.password === "updated" && <Alert variant="success" title="Password updated" />}
      {announcement && (
        <Alert variant="info" title={announcement.title}>
          <span className="whitespace-pre-line">{announcement.body}</span>
        </Alert>
      )}

      {/* Overview cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Estimated overall" value={formatBand(overall)} icon={TrendingUp} hint={overall === null ? "Complete a test to see it" : "Unofficial estimate"} />
        <StatCard label="Target band" value={formatBand(target)} icon={Target} hint={profile.exam_track === "academic" ? "Academic" : "General Training"} />
        <StatCard label="Progress to goal" value={overall === null ? "—" : `${progressPct}%`} icon={BarChart3}>
          <ProgressBar value={progressPct} className="mt-2" label="Progress to goal" />
        </StatCard>
        <StatCard label="Daily streak" value={<span className="flex items-center gap-1.5">{profile.current_streak}<Flame className="size-5 text-warning" /></span>} hint={`Best: ${profile.longest_streak} days`} />
        <StatCard label="Study time" value={formatMinutes(summary.total_minutes)} icon={Clock} hint={`${formatMinutes(weekMinutes)} this week`} />
        <StatCard label="Completed tests" value={summary.completed_tests} icon={CheckCircle2} hint={`${summary.writing_count} essays · ${summary.speaking_count} speaking`} />
      </div>

      {/* Skills */}
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {SKILLS.map((s) => (
          <SkillCard key={s} skill={s} current={bands.current[s]} previous={bands.previous[s]} target={target} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          title="Today's study plan"
          description={today.tasks.length ? `${doneToday} of ${today.tasks.length} done` : undefined}
          action={<Link href="/dashboard/study-plan" className="text-sm text-primary hover:underline">Full plan</Link>}
          className="lg:col-span-1"
        >
          {!today.plan ? (
            <EmptyState icon={CalendarCheck} title="No active plan" description="Generate a personalised plan from your goals and results." action={<RegeneratePlanButton label="Create my plan" />} />
          ) : today.tasks.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Nothing scheduled today" description="Enjoy a rest day, or review vocabulary to keep your streak." action={<Button asChild size="sm" variant="secondary"><Link href="/dashboard/vocabulary">Review words</Link></Button>} />
          ) : (
            <TaskList tasks={today.tasks} compact />
          )}
        </SectionCard>

        <SectionCard title="Weekly activity" description="Minutes studied in the last 7 days" className="lg:col-span-2">
          {weekMinutes === 0 ? (
            <EmptyState icon={BarChart3} title="No activity this week yet" description="Your study minutes will appear here as you practise." />
          ) : (
            <div className="pt-6">
              <ActivityBarChart data={activity} />
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Band progress" description="Estimated band per skill over time" className="lg:col-span-2">
          {trend.length === 0 ? (
            <EmptyState icon={TrendingUp} title="No band history yet" description="Complete a Listening or Reading test, or get Writing or Speaking feedback, to start your progress chart." action={<Button asChild size="sm"><Link href="/dashboard/listening">Start a test</Link></Button>} />
          ) : (
            <div className="pt-6">
              <BandTrendChart data={trend} series={trendSeries} />
            </div>
          )}
        </SectionCard>

        <SectionCard title="Weakness analysis" description="From your answers and feedback">
          {weaknesses.length === 0 ? (
            <EmptyState icon={Target} title="Not enough data yet" description="After a few tests we'll show the question types and criteria costing you the most marks." />
          ) : (
            <ul className="space-y-3">
              {weaknesses.slice(0, 4).map((w) => (
                <li key={w.id} className="rounded-lg border border-border p-3">
                  <p className="text-sm font-medium">{w.area}</p>
                  <p className="text-xs text-muted-foreground">{w.detail}</p>
                  <Link href={w.recommendation.href} className="mt-1.5 inline-block text-xs font-medium text-primary hover:underline">
                    {w.recommendation.title} →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Recent results" action={<Link href="/dashboard/progress" className="text-sm text-primary hover:underline">All results</Link>}>
          {recent.length === 0 ? (
            <EmptyState icon={Award} title="No results yet" description="Your test scores and AI evaluations will appear here." />
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((r) => (
                <li key={`${r.kind}-${r.id}`}>
                  <Link href={r.href} className="flex items-center justify-between gap-3 py-2.5 hover:text-primary">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{r.title}</p>
                      <p className="text-xs capitalize text-muted-foreground">{r.kind} · {formatDate(r.date)}</p>
                    </div>
                    <Badge variant="neutral" className="tabular-nums">{formatBand(r.band)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Continue learning">
          {cont.length === 0 ? (
            <EmptyState icon={PlayCircle} title="Nothing in progress" description="Unfinished tests, drafts and speaking sessions will appear here." />
          ) : (
            <ul className="space-y-2">
              {cont.map((c) => (
                <li key={c.id}>
                  <Link href={c.href} className="flex items-center justify-between rounded-lg border border-border p-3 hover:border-primary/40">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{c.title}</p>
                      <p className="text-xs text-muted-foreground">{c.subtitle}</p>
                    </div>
                    <PlayCircle className="size-4 shrink-0 text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Recommended lessons" action={<Link href="/dashboard/grammar" className="text-sm text-primary hover:underline">Grammar lab</Link>}>
          {lessons.length === 0 ? (
            <EmptyState icon={GraduationCap} title="All caught up" description="You've attempted every recommended lesson." />
          ) : (
            <ul className="space-y-2">
              {lessons.map((l) => (
                <li key={l.slug}>
                  <Link href={`/dashboard/grammar/${l.slug}`} className="block rounded-lg border border-border p-3 hover:border-primary/40">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium">{l.title}</p>
                      <Badge variant="outline">{l.level}</Badge>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{l.summary}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
