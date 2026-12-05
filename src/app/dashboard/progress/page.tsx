import type { Metadata } from "next";
import Link from "next/link";
import {
  Award,
  BarChart3,
  BookA,
  Lock,
  Mic,
  PenLine,
  Target,
  TrendingUp,
} from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import {
  getBandTrend,
  getCriteriaAverages,
  getLearningSummary,
  getMonthlyActivity,
  getRecentResults,
  getSkillBands,
  getWeaknesses,
} from "@/features/dashboard/data";
import {
  AccuracyChart,
  ActivityBarChart,
  BandTrendChart,
} from "@/components/analytics/charts";
import {
  SectionCard,
  SkillCard,
  StatCard,
} from "@/components/dashboard/widgets";
import { Badge, EmptyState, ProgressBar } from "@/components/ui/misc";
import { formatBand, formatDate, formatMinutes } from "@/lib/utils/format";
import { PLANS } from "@/config/plans";
import { Button } from "@/components/ui/button";
import {
  QUESTION_TYPE_LABELS,
  SKILLS,
  type QuestionType,
} from "@/types/domain";

export const metadata: Metadata = { title: "Progress" };

const CRITERIA_LABELS: Record<string, string> = {
  task_response: "Task achievement / response",
  coherence_cohesion: "Coherence & cohesion",
  fluency_coherence: "Fluency & coherence",
  lexical_resource: "Lexical resource",
  grammatical_range: "Grammatical range & accuracy",
  pronunciation: "Pronunciation",
};

function CriteriaBars({
  averages,
  target,
}: {
  averages: Record<string, number | null>;
  target: number;
}) {
  return (
    <ul className="space-y-3">
      {Object.entries(averages).map(([k, v]) => (
        <li key={k}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span>{CRITERIA_LABELS[k] ?? k}</span>
            <span className="font-medium tabular-nums">{formatBand(v)}</span>
          </div>
          <ProgressBar
            value={v ?? 0}
            max={9}
            label={CRITERIA_LABELS[k] ?? k}
            indicatorClassName={
              v !== null && v >= target ? "bg-success" : undefined
            }
          />
        </li>
      ))}
    </ul>
  );
}

function LockedAnalytics() {
  return (
    <SectionCard title="Detailed analytics">
      <EmptyState
        icon={Lock}
        title="Available on Pro and Premium"
        description="See accuracy by question type, monthly trends, and your Writing and Speaking criteria averages."
        action={
          <Button asChild size="sm">
            <Link href="/pricing">Compare plans</Link>
          </Button>
        }
      />
    </SectionCard>
  );
}

export default async function ProgressPage() {
  const { profile, plan } = await requireOnboardedViewer();
  const full = PLANS[plan].limits.fullAnalytics;
  const target = profile.target_band ?? 6.5;
  const [bands, summary30, trend, monthly, results, criteria] =
    await Promise.all([
      getSkillBands(profile.id),
      getLearningSummary(30),
      getBandTrend(profile.id, 365),
      getMonthlyActivity(6),
      getRecentResults(profile.id, 25),
      getCriteriaAverages(profile.id),
    ]);
  const { typeAccuracy, weaknesses } = await getWeaknesses(
    profile,
    bands.current,
  );

  const trendSeries = SKILLS.filter((s) =>
    trend.some((p) => p[s] !== undefined),
  );
  const minutes30 = summary30.activity.reduce((s, d) => s + d.minutes, 0);
  const activeDays30 = summary30.activity.filter(
    (d) => d.activities > 0,
  ).length;
  const daily = summary30.activity.map((d) => ({
    label: new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }),
    minutes: d.minutes,
  }));
  const accuracyBySkill = (["listening", "reading"] as const).map((skill) => ({
    skill,
    rows: typeAccuracy
      .filter((r) => r.skill === skill && r.total > 0)
      .map((r) => ({
        label:
          QUESTION_TYPE_LABELS[r.question_type as QuestionType] ??
          r.question_type,
        accuracy: Math.round((r.correct / r.total) * 100),
        total: r.total,
      }))
      .sort((a, b) => a.accuracy - b.accuracy),
  }));
  const vocabTotal = summary30.words_mastered + summary30.words_learning;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">
          Progress
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">
          Your progress
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-[15px]">
          Everything here comes from your own activity on IELTS Academy. Bands
          are unofficial estimates based on your practice results.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Estimated overall"
          value={formatBand(bands.overall)}
          icon={TrendingUp}
          hint={`Target ${formatBand(target)}`}
        />
        <StatCard
          label="Study time (30 days)"
          value={formatMinutes(minutes30)}
          icon={BarChart3}
          hint={`${activeDays30} active day${activeDays30 === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Tests & tasks"
          value={
            summary30.completed_tests +
            summary30.writing_count +
            summary30.speaking_count
          }
          icon={Award}
          hint={`${summary30.completed_tests} tests · ${summary30.writing_count} essays · ${summary30.speaking_count} speaking`}
        />
        <StatCard
          label="Words mastered"
          value={summary30.words_mastered}
          icon={BookA}
          hint={`${summary30.words_learning} still learning`}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SKILLS.map((s) => (
          <SkillCard
            key={s}
            skill={s}
            current={bands.current[s]}
            previous={bands.previous[s]}
            target={profile.target_band}
          />
        ))}
      </div>

      <SectionCard
        title="Band trend"
        description="Estimated band per skill over the last 12 months"
      >
        {trend.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No band history yet"
            description="Complete a test or get Writing or Speaking feedback to start this chart."
          />
        ) : (
          <div className="pt-6">
            <BandTrendChart data={trend} series={trendSeries} height={300} />
          </div>
        )}
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Daily study time"
          description="Minutes per day, last 30 days"
        >
          {minutes30 === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No activity in the last 30 days"
              description="Your study minutes will appear here as you practise."
            />
          ) : (
            <div className="pt-6">
              <ActivityBarChart data={daily} />
            </div>
          )}
        </SectionCard>
        <SectionCard
          title="Monthly activity"
          description="Minutes per month, last 6 months"
        >
          {!full ? (
            <EmptyState
              icon={Lock}
              title="Pro feature"
              description="Monthly trends are part of detailed analytics."
              action={
                <Link
                  href="/pricing"
                  className="text-sm text-primary hover:underline"
                >
                  Compare plans
                </Link>
              }
            />
          ) : monthly.every((m) => m.minutes === 0) ? (
            <EmptyState
              icon={BarChart3}
              title="No monthly activity yet"
              description="Come back after a few study sessions."
            />
          ) : (
            <div className="pt-6">
              <ActivityBarChart data={monthly} />
            </div>
          )}
        </SectionCard>
      </div>

      {full ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {accuracyBySkill.map(({ skill, rows }) => (
              <SectionCard
                key={skill}
                title={`${skill === "listening" ? "Listening" : "Reading"} accuracy by question type`}
                description="Across all your submitted tests, weakest first"
              >
                {rows.length === 0 ? (
                  <EmptyState
                    icon={Target}
                    title="No answers yet"
                    description={`Finish a ${skill} test to see which question types cost you marks.`}
                    action={
                      <Link
                        href={`/dashboard/${skill}`}
                        className="text-sm text-primary hover:underline"
                      >
                        Go to {skill}
                      </Link>
                    }
                  />
                ) : (
                  <div className="pt-6">
                    <AccuracyChart data={rows} />
                  </div>
                )}
              </SectionCard>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionCard
              title="Writing criteria"
              description={
                criteria.writing.count
                  ? `Average of your last ${criteria.writing.count} evaluation${criteria.writing.count === 1 ? "" : "s"}`
                  : undefined
              }
            >
              {criteria.writing.count === 0 ? (
                <EmptyState
                  icon={PenLine}
                  title="No writing feedback yet"
                  description="Submit an essay for AI feedback to see your criteria."
                />
              ) : (
                <CriteriaBars
                  averages={criteria.writing.averages}
                  target={target}
                />
              )}
            </SectionCard>
            <SectionCard
              title="Speaking criteria"
              description={
                criteria.speaking.count
                  ? `Average of your last ${criteria.speaking.count} evaluation${criteria.speaking.count === 1 ? "" : "s"}`
                  : undefined
              }
            >
              {criteria.speaking.count === 0 ? (
                <EmptyState
                  icon={Mic}
                  title="No speaking feedback yet"
                  description="Complete a speaking session to see your criteria."
                />
              ) : (
                <CriteriaBars
                  averages={criteria.speaking.averages}
                  target={target}
                />
              )}
            </SectionCard>
            <SectionCard
              title="Vocabulary"
              description="Words you have studied"
            >
              {vocabTotal === 0 ? (
                <EmptyState
                  icon={BookA}
                  title="No words studied yet"
                  description="Review flashcards to build your word bank."
                  action={
                    <Link
                      href="/dashboard/vocabulary/review?mode=new"
                      className="text-sm text-primary hover:underline"
                    >
                      Learn new words
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-3 text-sm">
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span>Mastered</span>
                      <span className="font-medium tabular-nums">
                        {summary30.words_mastered}
                      </span>
                    </div>
                    <ProgressBar
                      value={summary30.words_mastered}
                      max={vocabTotal}
                      indicatorClassName="bg-success"
                      label="Mastered words"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span>Learning</span>
                      <span className="font-medium tabular-nums">
                        {summary30.words_learning}
                      </span>
                    </div>
                    <ProgressBar
                      value={summary30.words_learning}
                      max={vocabTotal}
                      label="Words in progress"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    A word counts as mastered once its review interval reaches
                    21 days.
                  </p>
                </div>
              )}
            </SectionCard>
          </div>
        </>
      ) : (
        <LockedAnalytics />
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          title="Focus areas"
          description="Where you are losing the most marks"
        >
          {weaknesses.length === 0 ? (
            <EmptyState
              icon={Target}
              title="Not enough data yet"
              description="After a few tests and evaluations, we'll highlight your weakest areas."
            />
          ) : (
            <ul className="space-y-3">
              {weaknesses.slice(0, 6).map((w) => (
                <li key={w.id} className="rounded-lg border border-border p-3">
                  <p className="text-sm font-medium">{w.area}</p>
                  <p className="text-xs text-muted-foreground">{w.detail}</p>
                  <Link
                    href={w.recommendation.href}
                    className="mt-1.5 inline-block text-xs font-medium text-primary hover:underline"
                  >
                    {w.recommendation.title} →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
        <SectionCard title="Results history" className="lg:col-span-2">
          {results.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No results yet"
              description="Your test scores and AI evaluations will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th scope="col" className="pb-2 font-medium">
                      Activity
                    </th>
                    <th scope="col" className="pb-2 font-medium">
                      Type
                    </th>
                    <th scope="col" className="pb-2 font-medium">
                      Date
                    </th>
                    <th scope="col" className="pb-2 text-right font-medium">
                      Band
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {results.map((r) => (
                    <tr key={`${r.kind}-${r.id}`}>
                      <td className="py-2.5 pr-3">
                        <Link
                          href={r.href}
                          className="font-medium hover:text-primary"
                        >
                          {r.title}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 capitalize text-muted-foreground">
                        {r.kind}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {formatDate(r.date)}
                      </td>
                      <td className="py-2.5 text-right">
                        <Badge variant="neutral" className="tabular-nums">
                          {formatBand(r.band)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
