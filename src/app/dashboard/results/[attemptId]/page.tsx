import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Clock, Info, Mic, PenLine, RotateCcw } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { loadTestStructure } from "@/features/tests/loader";
import { ReviewSection } from "@/components/exam/review-section";
import type { AnswerState, ReviewInfo } from "@/components/exam/question-renderers";
import { Card } from "@/components/ui/card";
import { Alert, Badge, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { formatBand, formatDate, formatDuration } from "@/lib/utils/format";
import { QUESTION_TYPE_LABELS, type QuestionType, type Skill } from "@/types/domain";
import { StartTestButton } from "@/components/exam/start-test-button";
import { StartSpeakingButton } from "@/components/speaking/start-speaking-button";

export const metadata: Metadata = { title: "Test results" };

export default async function ResultsPage({ params, searchParams }: PageProps<"/dashboard/results/[attemptId]">) {
  const { attemptId } = await params;
  const sp = await searchParams;
  if (!z.string().uuid().safeParse(attemptId).success) notFound();
  const viewer = await requireOnboardedViewer();
  const supabase = await createClient();
  const { data: attempt } = await supabase.from("test_attempts").select("*").eq("id", attemptId).maybeSingle();
  if (!attempt || attempt.user_id !== viewer.user.id) notFound();
  if (attempt.status === "in_progress") redirect(`/exam/${attemptId}`);

  const structure = await loadTestStructure(attempt.test_id);
  if (!structure) notFound();
  const { test, sections } = structure;
  const admin = createAdminClient();
  const questionIds = sections.flatMap((s) => s.groups.flatMap((g) => g.questions.map((q) => q.id)));
  const audioSectionIds = sections.filter((s) => s.skill === "listening").map((s) => s.id);
  // Answer keys are only released after submission, to the attempt's owner.
  const [{ data: keys }, { data: ua }, { data: writing }, { data: sectionAudio }, { data: speaking }] = await Promise.all([
    questionIds.length ? admin.from("question_answers").select("question_id, answers, explanation").in("question_id", questionIds) : Promise.resolve({ data: [] }),
    admin.from("user_answers").select("question_id, answer, is_flagged, is_correct").eq("attempt_id", attemptId),
    admin.from("writing_submissions").select("id, status, word_count, writing_prompts(title, task_number), writing_evaluations(overall_band)").eq("attempt_id", attemptId),
    audioSectionIds.length ? admin.from("test_sections").select("id, listening_audio(transcript)").in("id", audioSectionIds) : Promise.resolve({ data: [] }),
    admin.from("speaking_sessions").select("id, status").eq("attempt_id", attemptId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const answers: Record<string, AnswerState> = {};
  for (const a of ua ?? []) answers[a.question_id] = { answer: a.answer, flagged: a.is_flagged };
  const review: Record<string, ReviewInfo> = {};
  const correctById = new Map((ua ?? []).map((a) => [a.question_id, a.is_correct === true]));
  for (const k of (keys ?? []) as { question_id: string; answers: string[]; explanation: string | null }[]) {
    review[k.question_id] = { correct: correctById.get(k.question_id) ?? false, answers: k.answers, explanation: k.explanation };
  }
  const transcripts = new Map(
    ((sectionAudio ?? []) as { id: string; listening_audio: { transcript: string | null } | { transcript: string | null }[] | null }[]).map((s) => [
      s.id,
      (Array.isArray(s.listening_audio) ? s.listening_audio[0] : s.listening_audio)?.transcript ?? null,
    ]),
  );

  const raw = attempt.raw_scores as Record<string, { raw: number; total: number }>;
  const bands = attempt.band_scores as Record<string, number>;
  const skillsInTest = [...new Set(sections.map((s) => s.skill))] as Skill[];
  const isFull = test.test_type === "full";

  // Accuracy by question type for this attempt.
  const byType = new Map<string, { total: number; correct: number }>();
  for (const s of sections) for (const g of s.groups) for (const q of g.questions) {
    const t = byType.get(g.type) ?? { total: 0, correct: 0 };
    t.total++;
    if (review[q.id]?.correct) t.correct++;
    byType.set(g.type, t);
  }
  const onlyMistakes = sp.filter === "mistakes";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={attempt.mode === "exam" ? "Exam mode result" : "Practice result"}
        title={test.title}
        description={`Submitted ${formatDate(attempt.submitted_at, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}`}
        actions={
          <>
            {test.test_type !== "full" && <StartTestButton testId={test.id} mode={attempt.mode} label="Retake" variant="secondary" icon={<RotateCcw />} />}
            <Button asChild variant="ghost"><Link href={`/dashboard/${test.test_type === "full" ? "mock-tests" : test.test_type}`}>Back to tests</Link></Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">{isFull ? "Overall band" : "Estimated band"}</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums">{formatBand(attempt.overall_band === null ? null : Number(attempt.overall_band))}</p>
          {isFull && attempt.overall_band === null && <p className="mt-1 text-xs text-muted-foreground">Available once Writing and Speaking are evaluated</p>}
        </Card>
        {skillsInTest.filter((s) => s !== "speaking").map((s) => (
          <Card key={s} className="p-5">
            <p className="text-sm capitalize text-muted-foreground">{s}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{formatBand(bands[s] ?? null)}</p>
            {raw[s] && <p className="text-xs text-muted-foreground">{raw[s].raw} / {raw[s].total} correct</p>}
            {s === "writing" && bands.writing === undefined && <p className="text-xs text-muted-foreground">Awaiting AI evaluation</p>}
          </Card>
        ))}
        {isFull && (
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Speaking</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{formatBand(bands.speaking ?? null)}</p>
            {bands.speaking === undefined && <p className="text-xs text-muted-foreground">Complete the speaking part</p>}
          </Card>
        )}
        <Card className="p-5">
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="size-3.5" /> Time spent</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{formatDuration(attempt.time_spent_seconds)}</p>
        </Card>
      </div>

      <Alert variant="info" title="About these scores">
        Listening and Reading bands are converted from your raw score using standard conversion tables; official conversions vary slightly by test version. Writing and Speaking bands are AI estimates. None of these are official IELTS results.
      </Alert>

      {isFull && bands.speaking === undefined && (
        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Mic className="mt-0.5 size-5 text-primary" />
            <div>
              <p className="font-medium">Complete the Speaking test</p>
              <p className="text-sm text-muted-foreground">An 11–14 minute interview with the AI examiner completes your full mock score.</p>
            </div>
          </div>
          {speaking && speaking.status === "in_progress" ? (
            <Button asChild><Link href={`/dashboard/speaking/session/${speaking.id}`}>Resume speaking</Link></Button>
          ) : (
            <StartSpeakingButton mode="full" attemptId={attemptId} label="Start speaking test" />
          )}
        </Card>
      )}

      {(writing ?? []).length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Writing tasks</h2>
          <ul className="divide-y divide-border">
            {(writing ?? []).map((w) => {
              const p = (Array.isArray(w.writing_prompts) ? w.writing_prompts[0] : w.writing_prompts) as { title: string; task_number: number } | null;
              const ev = (Array.isArray(w.writing_evaluations) ? w.writing_evaluations[0] : w.writing_evaluations) as { overall_band: number } | null;
              return (
                <li key={w.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <PenLine className="size-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">Task {p?.task_number}: {p?.title}</p>
                      <p className="text-xs text-muted-foreground">{w.word_count} words · {w.status === "evaluated" ? "Evaluated" : w.status === "failed" ? "Evaluation failed" : w.status === "evaluating" ? "Evaluating…" : "Awaiting evaluation"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {ev && <Badge variant="neutral" className="tabular-nums">{formatBand(Number(ev.overall_band))}</Badge>}
                    <Button asChild size="sm" variant="secondary"><Link href={`/dashboard/writing/submissions/${w.id}`}>View</Link></Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {byType.size > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Accuracy by question type</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {[...byType.entries()].map(([type, v]) => (
              <div key={type} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span>{QUESTION_TYPE_LABELS[type as QuestionType] ?? type}</span>
                <span className="tabular-nums text-muted-foreground">{v.correct}/{v.total} · {Math.round((v.correct / v.total) * 100)}%</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {questionIds.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Review answers</h2>
            <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
              <Link href={`?filter=all`} className={`rounded-md px-3 py-1 ${!onlyMistakes ? "bg-surface shadow-xs" : "text-muted-foreground"}`}>All questions</Link>
              <Link href={`?filter=mistakes`} className={`rounded-md px-3 py-1 ${onlyMistakes ? "bg-surface shadow-xs" : "text-muted-foreground"}`}>Mistakes only</Link>
            </div>
          </div>
          <Tabs defaultValue={sections.find((s) => s.groups.length)?.skill}>
            {skillsInTest.filter((s) => s === "listening" || s === "reading").length > 1 && (
              <TabsList>
                {skillsInTest.filter((s) => s === "listening" || s === "reading").map((s) => (
                  <TabsTrigger key={s} value={s} className="capitalize">{s}</TabsTrigger>
                ))}
              </TabsList>
            )}
            {(["listening", "reading"] as const).map((skill) => (
              <TabsContent key={skill} value={skill} className="space-y-8">
                {sections.filter((s) => s.skill === skill && s.groups.length).map((s) => (
                  <ReviewSection key={s.id} section={s} answers={answers} review={review} transcript={transcripts.get(s.id) ?? null} onlyMistakes={onlyMistakes} />
                ))}
              </TabsContent>
            ))}
          </Tabs>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Info className="size-3.5" /> Use the AI tutor to ask about any answer you don&apos;t understand.</p>
        </div>
      )}
    </div>
  );
}
