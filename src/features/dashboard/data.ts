import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getSkillBands } from "@/features/analytics/bands";
import { detectWeaknesses, averageCriteria, type TypeAccuracy } from "@/features/analytics/insights";
import { getUserTimezone, localDate } from "@/services/gamification";
import type { Profile, Skill } from "@/types/domain";
import type { BandPoint } from "@/components/analytics/charts";

export interface LearningSummary {
  total_minutes: number;
  completed_tests: number;
  writing_count: number;
  speaking_count: number;
  words_mastered: number;
  words_learning: number;
  activity: { day: string; minutes: number; activities: number }[];
}

export async function getLearningSummary(days = 7): Promise<LearningSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_learning_summary", { p_days: days });
  if (error || !data) {
    return { total_minutes: 0, completed_tests: 0, writing_count: 0, speaking_count: 0, words_mastered: 0, words_learning: 0, activity: [] };
  }
  return data as LearningSummary;
}

export async function getBandTrend(userId: string, sinceDays = 180): Promise<BandPoint[]> {
  const supabase = await createClient();
  const since = new Date(Date.now() - sinceDays * 86_400_000).toISOString();
  const { data } = await supabase
    .from("progress_records")
    .select("skill, band, recorded_at")
    .eq("user_id", userId)
    .not("band", "is", null)
    .in("skill", ["listening", "reading", "writing", "speaking"])
    .gte("recorded_at", since)
    .order("recorded_at", { ascending: true })
    .limit(500);
  const byDay = new Map<string, BandPoint>();
  for (const r of data ?? []) {
    const label = new Date(r.recorded_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const point = byDay.get(label) ?? { label };
    point[r.skill] = Number(r.band);
    byDay.set(label, point);
  }
  return [...byDay.values()];
}

export async function getWeaknesses(profile: Profile, bands: Record<Skill, number | null>) {
  const supabase = await createClient();
  const [typeRes, writingRes, speakingRes] = await Promise.all([
    supabase.rpc("my_question_type_accuracy"),
    supabase
      .from("writing_evaluations")
      .select("task_response, coherence_cohesion, lexical_resource, grammatical_range")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("speaking_evaluations")
      .select("fluency_coherence, lexical_resource, grammatical_range, pronunciation")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  const typeAccuracy = ((typeRes.data ?? []) as TypeAccuracy[]).map((r) => ({ ...r, total: Number(r.total), correct: Number(r.correct) }));
  return {
    typeAccuracy,
    weaknesses: detectWeaknesses({
      typeAccuracy,
      writing: averageCriteria(writingRes.data ?? [], ["task_response", "coherence_cohesion", "lexical_resource", "grammatical_range"]),
      speaking: averageCriteria(speakingRes.data ?? [], ["fluency_coherence", "lexical_resource", "grammatical_range", "pronunciation"]),
      bands,
      targetBand: profile.target_band,
    }),
  };
}

export interface RecentResult {
  id: string;
  kind: "test" | "writing" | "speaking";
  title: string;
  band: number | null;
  date: string;
  href: string;
}

export async function getRecentResults(userId: string, limit = 5): Promise<RecentResult[]> {
  const supabase = await createClient();
  const [tests, writing, speaking] = await Promise.all([
    supabase
      .from("test_attempts")
      .select("id, overall_band, submitted_at, mock_tests(title)")
      .eq("user_id", userId)
      .eq("status", "submitted")
      .order("submitted_at", { ascending: false })
      .limit(limit),
    supabase
      .from("writing_evaluations")
      .select("submission_id, overall_band, created_at, writing_submissions(writing_prompts(title, task_number))")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("speaking_evaluations")
      .select("session_id, overall_band, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
  ]);
  const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));
  const items: RecentResult[] = [
    ...(tests.data ?? []).map((t) => ({
      id: t.id as string,
      kind: "test" as const,
      title: (one(t.mock_tests as { title: string } | { title: string }[]))?.title ?? "Practice test",
      band: t.overall_band === null ? null : Number(t.overall_band),
      date: t.submitted_at as string,
      href: `/dashboard/results/${t.id}`,
    })),
    ...(writing.data ?? []).map((w) => {
      const sub = one(w.writing_submissions as unknown as { writing_prompts: { title: string; task_number: number } | null });
      const prompt = one(sub?.writing_prompts);
      return {
        id: w.submission_id as string,
        kind: "writing" as const,
        title: prompt ? `Writing Task ${prompt.task_number}: ${prompt.title}` : "Writing",
        band: Number(w.overall_band),
        date: w.created_at as string,
        href: `/dashboard/writing/submissions/${w.submission_id}`,
      };
    }),
    ...(speaking.data ?? []).map((s) => ({
      id: s.session_id as string,
      kind: "speaking" as const,
      title: "Speaking session",
      band: Number(s.overall_band),
      date: s.created_at as string,
      href: `/dashboard/speaking/session/${s.session_id}`,
    })),
  ];
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

export async function getTodayTasks(userId: string) {
  const supabase = await createClient();
  const today = localDate(await getUserTimezone(userId));
  const { data: plan } = await supabase.from("study_plans").select("id, end_date, summary").eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!plan) return { plan: null, today, tasks: [] as TaskRow[] };
  const { data: tasks } = await supabase
    .from("study_plan_tasks")
    .select("id, title, description, skill, duration_minutes, href, status, scheduled_date")
    .eq("plan_id", plan.id)
    .eq("scheduled_date", today)
    .order("sort_order");
  return { plan, today, tasks: (tasks ?? []) as TaskRow[] };
}

export interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  skill: string;
  duration_minutes: number;
  href: string | null;
  status: "pending" | "completed" | "skipped";
  scheduled_date: string;
}

export async function getContinueLearning(userId: string) {
  const supabase = await createClient();
  const [attempts, drafts, sessions] = await Promise.all([
    supabase
      .from("test_attempts")
      .select("id, started_at, expires_at, mock_tests(title, test_type)")
      .eq("user_id", userId)
      .eq("status", "in_progress")
      .order("started_at", { ascending: false })
      .limit(3),
    supabase
      .from("writing_submissions")
      .select("id, prompt_id, word_count, updated_at, writing_prompts(title, task_number)")
      .eq("user_id", userId)
      .eq("status", "draft")
      .is("attempt_id", null)
      .order("updated_at", { ascending: false })
      .limit(3),
    supabase
      .from("speaking_sessions")
      .select("id, mode, started_at")
      .eq("user_id", userId)
      .eq("status", "in_progress")
      .order("started_at", { ascending: false })
      .limit(2),
  ]);
  const now = Date.now();
  const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));
  return [
    ...(attempts.data ?? [])
      .filter((a) => !a.expires_at || new Date(a.expires_at).getTime() > now)
      .map((a) => {
        const t = one(a.mock_tests as unknown as { title: string; test_type: string });
        return { id: a.id as string, title: t?.title ?? "Test", subtitle: "Test in progress", href: `/exam/${a.id}` };
      }),
    ...(drafts.data ?? []).map((d) => {
      const p = one(d.writing_prompts as unknown as { title: string; task_number: number });
      return { id: d.id as string, title: p ? `Task ${p.task_number}: ${p.title}` : "Writing draft", subtitle: `Draft · ${d.word_count} words`, href: `/dashboard/writing/${d.prompt_id}` };
    }),
    ...(sessions.data ?? []).map((s) => ({ id: s.id as string, title: "Speaking session", subtitle: "In progress", href: `/dashboard/speaking/session/${s.id}` })),
  ];
}

export async function getRecommendedLessons(userId: string, level: string | null) {
  const supabase = await createClient();
  const [lessons, attempts] = await Promise.all([
    supabase.from("grammar_lessons").select("slug, title, level, summary").eq("status", "published").order("sort_order").limit(60),
    supabase.from("grammar_attempts").select("lesson_id, grammar_lessons(slug)").eq("user_id", userId).limit(200),
  ]);
  const done = new Set(
    (attempts.data ?? []).map((a) => (Array.isArray(a.grammar_lessons) ? a.grammar_lessons[0]?.slug : (a.grammar_lessons as { slug: string } | null)?.slug)),
  );
  const order = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const idx = Math.max(0, order.indexOf(level ?? "B1"));
  return (lessons.data ?? [])
    .filter((l) => !done.has(l.slug))
    .sort((a, b) => Math.abs(order.indexOf(a.level) - idx) - Math.abs(order.indexOf(b.level) - idx))
    .slice(0, 3);
}

export { getSkillBands };

/** Minutes and activity count per calendar month (UTC), from the user's own progress records. */
export async function getMonthlyActivity(months = 6): Promise<{ label: string; minutes: number; activities: number }[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_monthly_activity", { p_months: months });
  return ((data ?? []) as { month: string; minutes: number; activities: number }[]).map((r) => ({
    label: new Date(`${r.month}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }),
    minutes: Number(r.minutes),
    activities: Number(r.activities),
  }));
}

/** Average writing/speaking criterion bands over the user's latest evaluations. */
export async function getCriteriaAverages(userId: string, limit = 10) {
  const supabase = await createClient();
  const [w, s] = await Promise.all([
    supabase.from("writing_evaluations").select("task_response, coherence_cohesion, lexical_resource, grammatical_range").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit),
    supabase.from("speaking_evaluations").select("fluency_coherence, lexical_resource, grammatical_range, pronunciation").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit),
  ]);
  return {
    writing: { count: w.data?.length ?? 0, averages: averageCriteria(w.data ?? [], ["task_response", "coherence_cohesion", "lexical_resource", "grammatical_range"]) },
    speaking: { count: s.data?.length ?? 0, averages: averageCriteria(s.data ?? [], ["fluency_coherence", "lexical_resource", "grammatical_range", "pronunciation"]) },
  };
}

/** Most recent published announcement from the last 14 days (RLS: students read published only). */
export async function getLatestAnnouncement(): Promise<{ id: string; title: string; body: string; published_at: string } | null> {
  const supabase = await createClient();
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const { data } = await supabase
    .from("announcements")
    .select("id, title, body, published_at")
    .eq("status", "published")
    .gte("published_at", since)
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}
