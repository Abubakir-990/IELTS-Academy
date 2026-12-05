import Link from "next/link";
import { ClipboardList, Clock, Lock, PlayCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { StartTestButton } from "@/components/exam/start-test-button";
import { planAtLeast } from "@/config/plans";
import { formatBand, formatDate } from "@/lib/utils/format";
import type { Viewer } from "@/lib/auth/session";

type TestType = "listening" | "reading" | "full";

export async function TestCatalog({ viewer, testType }: { viewer: Viewer; testType: TestType }) {
  const supabase = await createClient();
  const track = viewer.profile.exam_track;
  const { data: tests } = await supabase
    .from("mock_tests")
    .select("id, title, description, exam_track, difficulty, min_plan, test_sections(skill, duration_minutes)")
    .eq("status", "published")
    .eq("test_type", testType)
    .in("exam_track", ["both", track])
    .order("created_at", { ascending: true });
  const ids = (tests ?? []).map((t) => t.id);
  const { data: attempts } = ids.length
    ? await supabase
        .from("test_attempts")
        .select("id, test_id, status, overall_band, band_scores, submitted_at, mode")
        .eq("user_id", viewer.user.id)
        .in("test_id", ids)
        .order("created_at", { ascending: false })
    : { data: [] };

  if (!tests?.length) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No tests available yet"
        description={`New ${testType === "full" ? "mock exams" : `${testType} tests`} for ${track === "academic" ? "Academic" : "General Training"} will appear here when they're published.`}
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {tests.map((t) => {
        const sections = (t.test_sections ?? []) as { skill: string; duration_minutes: number | null }[];
        const minutes = sections.filter((s) => s.skill !== "speaking").reduce((s, x) => s + (x.duration_minutes ?? 0), 0);
        const mine = (attempts ?? []).filter((a) => a.test_id === t.id);
        const inProgress = mine.find((a) => a.status === "in_progress");
        const done = mine.filter((a) => a.status === "submitted");
        const best = done.reduce<number | null>((b, a) => {
          const band = testType === "full" ? a.overall_band : (a.band_scores as Record<string, number>)?.[testType] ?? a.overall_band;
          return band !== null && band !== undefined && (b === null || Number(band) > b) ? Number(band) : b;
        }, null);
        const locked = !planAtLeast(viewer.plan, t.min_plan) && !viewer.isAdmin;
        return (
          <Card key={t.id} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold">{t.title}</h3>
              {locked ? <Badge variant="warning"><Lock /> {t.min_plan}</Badge> : <Badge variant="neutral" className="capitalize">{t.difficulty}</Badge>}
            </div>
            {t.description && <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{t.description}</p>}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Clock className="size-3.5" /> {minutes} min{testType === "full" ? " + speaking" : ""}</span>
              <span>{t.exam_track === "both" ? "Academic & General" : t.exam_track === "academic" ? "Academic" : "General Training"}</span>
              {done.length > 0 && <span>{done.length} attempt{done.length === 1 ? "" : "s"} · best {formatBand(best)}</span>}
            </div>
            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              {locked ? (
                <Button asChild size="sm" variant="secondary"><Link href="/pricing">See plans</Link></Button>
              ) : inProgress ? (
                <Button asChild size="sm"><Link href={`/exam/${inProgress.id}`}><PlayCircle /> Resume</Link></Button>
              ) : (
                <>
                  <StartTestButton testId={t.id} mode="exam" label="Exam mode" size="sm" />
                  {testType !== "full" && <StartTestButton testId={t.id} mode="practice" label="Practice mode" size="sm" variant="secondary" />}
                </>
              )}
              {done[0] && (
                <Button asChild size="sm" variant="ghost"><Link href={`/dashboard/results/${done[0].id}`}>Last result</Link></Button>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export async function AttemptHistory({ viewer, testType }: { viewer: Viewer; testType?: TestType }) {
  const supabase = await createClient();
  let query = supabase
    .from("test_attempts")
    .select("id, status, mode, overall_band, band_scores, submitted_at, started_at, mock_tests!inner(title, test_type)")
    .eq("user_id", viewer.user.id)
    .eq("status", "submitted")
    .order("submitted_at", { ascending: false })
    .limit(20);
  if (testType) query = query.eq("mock_tests.test_type", testType);
  const { data } = await query;
  if (!data?.length) return <p className="text-sm text-muted-foreground">No completed attempts yet.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-surface-2 text-left">
          <tr>
            <th className="px-4 py-2.5 font-medium">Test</th>
            <th className="px-4 py-2.5 font-medium">Mode</th>
            <th className="px-4 py-2.5 font-medium">Date</th>
            <th className="px-4 py-2.5 font-medium">Band</th>
            <th className="px-4 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {data.map((a) => {
            const t = (Array.isArray(a.mock_tests) ? a.mock_tests[0] : a.mock_tests) as { title: string; test_type: string };
            const band = t.test_type === "full" ? a.overall_band : (a.band_scores as Record<string, number>)?.[t.test_type] ?? a.overall_band;
            return (
              <tr key={a.id} className="border-t border-border">
                <td className="px-4 py-2.5">{t.title}</td>
                <td className="px-4 py-2.5 capitalize text-muted-foreground">{a.mode}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{formatDate(a.submitted_at)}</td>
                <td className="px-4 py-2.5 font-medium tabular-nums">{formatBand(band === null || band === undefined ? null : Number(band))}</td>
                <td className="px-4 py-2.5 text-right"><Link href={`/dashboard/results/${a.id}`} className="text-primary hover:underline">Review</Link></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
