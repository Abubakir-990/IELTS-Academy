import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, CircleAlert, Lightbulb, Repeat2, Sparkles } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { mapWritingPrompt } from "@/features/tests/loader";
import { Card } from "@/components/ui/card";
import { Alert, Badge, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { WritingVisualView } from "@/components/writing/visual";
import { EvaluationPoller, RetryEvaluationButton } from "@/components/writing/evaluation-status";
import { formatBand, formatDate, formatDuration } from "@/lib/utils/format";
import type { WritingEvaluation } from "@/lib/ai/schemas";

export const metadata: Metadata = { title: "Writing feedback" };

const CRITERIA: { key: keyof WritingEvaluation["criteria"]; label: (task: number) => string }[] = [
  { key: "task_response", label: (t) => (t === 1 ? "Task Achievement" : "Task Response") },
  { key: "coherence_cohesion", label: () => "Coherence & Cohesion" },
  { key: "lexical_resource", label: () => "Lexical Resource" },
  { key: "grammatical_range", label: () => "Grammatical Range & Accuracy" },
];

export default async function WritingSubmissionPage({ params }: PageProps<"/dashboard/writing/submissions/[id]">) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const viewer = await requireOnboardedViewer();
  const supabase = await createClient();
  const { data: sub } = await supabase
    .from("writing_submissions")
    .select("*, writing_prompts(*), writing_evaluations(*)")
    .eq("id", id)
    .maybeSingle();
  if (!sub || sub.user_id !== viewer.user.id) notFound();
  const promptRow = Array.isArray(sub.writing_prompts) ? sub.writing_prompts[0] : sub.writing_prompts;
  if (!promptRow) notFound();
  const prompt = mapWritingPrompt(promptRow);
  const evRow = (Array.isArray(sub.writing_evaluations) ? sub.writing_evaluations[0] : sub.writing_evaluations) as
    | { overall_band: number; feedback: WritingEvaluation; improved_version: string | null; created_at: string }
    | null
    | undefined;
  const fb = evRow?.feedback;
  // Sample answers are hidden during a live mock exam and shown once a response is submitted.
  const sample = sub.status !== "draft" ? (promptRow.sample_answer as string | null) : null;

  return (
    <div className="space-y-6">
      <Link href={sub.attempt_id ? `/dashboard/results/${sub.attempt_id}` : "/dashboard/writing"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {sub.attempt_id ? "Back to mock result" : "Writing tasks"}
      </Link>
      <PageHeader
        eyebrow={`Task ${prompt.taskNumber} feedback`}
        title={prompt.title}
        description={`Submitted ${formatDate(sub.submitted_at ?? sub.updated_at, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} · ${sub.word_count} words · ${formatDuration(sub.time_spent_seconds)}`}
        actions={!sub.attempt_id && <Button asChild variant="secondary"><Link href={`/dashboard/writing/${prompt.id}`}>Write again</Link></Button>}
      />

      <EvaluationPoller submissionId={sub.id} status={sub.status} />
      {sub.status === "failed" && (
        <Alert variant="danger" title="We couldn't evaluate this response">
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span>The AI service didn&apos;t return a valid result. Your writing is saved; you can try again.</span>
            <RetryEvaluationButton submissionId={sub.id} />
          </div>
        </Alert>
      )}
      {sub.status === "draft" && (
        <Alert variant="info" title="This response hasn't been submitted">
          {sub.attempt_id ? "It will be evaluated when the mock exam is submitted." : <Link className="underline" href={`/dashboard/writing/${prompt.id}`}>Continue writing</Link>}
        </Alert>
      )}

      {fb && evRow && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="p-5 lg:col-span-1">
              <p className="text-sm text-muted-foreground">Estimated band</p>
              <p className="mt-1 text-4xl font-semibold tabular-nums">{formatBand(Number(evRow.overall_band))}</p>
              <Badge variant="warning" className="mt-2">Unofficial AI estimate</Badge>
            </Card>
            {CRITERIA.map((c) => (
              <Card key={c.key} className="p-5">
                <p className="text-sm text-muted-foreground">{c.label(prompt.taskNumber)}</p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">{formatBand(fb.criteria[c.key]?.band ?? null)}</p>
              </Card>
            ))}
          </div>

          <Card className="space-y-4 p-5">
            <h2 className="font-semibold">Summary</h2>
            <p className="text-[15px] leading-relaxed">{fb.summary}</p>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-success"><CheckCircle2 className="size-4" /> Strengths</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm">{fb.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-warning"><Lightbulb className="size-4" /> To improve</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm">{fb.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {CRITERIA.map((c) => (
              <Card key={c.key} className="p-5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold">{c.label(prompt.taskNumber)}</h3>
                  <Badge variant="neutral" className="tabular-nums">{formatBand(fb.criteria[c.key]?.band ?? null)}</Badge>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{fb.criteria[c.key]?.comment}</p>
              </Card>
            ))}
          </div>

          {(fb.task_coverage.covered.length > 0 || fb.task_coverage.missing.length > 0) && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">Task coverage</h2>
              <ul className="space-y-1.5 text-sm">
                {fb.task_coverage.covered.map((c, i) => <li key={`c${i}`} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />{c}</li>)}
                {fb.task_coverage.missing.map((c, i) => <li key={`m${i}`} className="flex gap-2"><CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" />{c}</li>)}
              </ul>
            </Card>
          )}

          {fb.corrections.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">Corrections</h2>
              <ul className="divide-y divide-border">
                {fb.corrections.map((c, i) => (
                  <li key={i} className="space-y-1 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral" className="capitalize">{c.type}</Badge>
                      <span className="text-danger line-through decoration-danger/60">{c.original}</span>
                      <span aria-hidden>→</span>
                      <span className="font-medium text-success">{c.suggestion}</span>
                    </div>
                    <p className="text-muted-foreground">{c.explanation}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {(fb.vocabulary_suggestions.length > 0 || fb.repetition.length > 0 || fb.coherence_issues.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {fb.vocabulary_suggestions.length > 0 && (
                <Card className="p-5">
                  <h2 className="mb-3 flex items-center gap-1.5 font-semibold"><Sparkles className="size-4 text-primary" /> Vocabulary upgrades</h2>
                  <ul className="space-y-3 text-sm">
                    {fb.vocabulary_suggestions.map((v, i) => (
                      <li key={i}>
                        <span className="font-medium">{v.original}</span> → {v.alternatives.join(", ")}
                        <p className="text-muted-foreground">{v.explanation}</p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              {(fb.repetition.length > 0 || fb.coherence_issues.length > 0) && (
                <Card className="space-y-4 p-5">
                  {fb.repetition.length > 0 && (
                    <div>
                      <h2 className="mb-2 flex items-center gap-1.5 font-semibold"><Repeat2 className="size-4 text-primary" /> Repeated words</h2>
                      <ul className="space-y-1 text-sm">
                        {fb.repetition.map((r, i) => <li key={i}><span className="font-medium">{r.word}</span> ×{r.count}{r.alternatives.length > 0 && <span className="text-muted-foreground">: try {r.alternatives.join(", ")}</span>}</li>)}
                      </ul>
                    </div>
                  )}
                  {fb.coherence_issues.length > 0 && (
                    <div>
                      <h2 className="mb-2 font-semibold">Coherence notes</h2>
                      <ul className="list-disc space-y-1 pl-5 text-sm">{fb.coherence_issues.map((c, i) => <li key={i}>{c}</li>)}</ul>
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Your response</h2>
          <div className="whitespace-pre-line text-[15px] leading-7">{sub.content || <span className="text-muted-foreground">(empty)</span>}</div>
        </Card>
        {evRow?.improved_version ? (
          <Card className="p-5">
            <h2 className="mb-1 font-semibold">Improved version</h2>
            <p className="mb-3 text-xs text-muted-foreground">Your ideas, rewritten by the AI at a higher level. Use it to compare phrasing, not to memorise.</p>
            <div className="whitespace-pre-line text-[15px] leading-7">{evRow.improved_version}</div>
          </Card>
        ) : (
          <Card className="p-5">
            <h2 className="mb-3 font-semibold">The task</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed">{prompt.prompt}</p>
            {prompt.visual && <div className="mt-3"><WritingVisualView visual={prompt.visual} /></div>}
          </Card>
        )}
      </div>

      {sample && (
        <details className="rounded-xl border border-border bg-surface p-5">
          <summary className="cursor-pointer font-semibold">Model answer</summary>
          <p className="mt-1 text-xs text-muted-foreground">One possible high-scoring approach written by our team. There are many ways to answer well.</p>
          <div className="mt-3 whitespace-pre-line text-[15px] leading-7">{sample}</div>
        </details>
      )}

      <p className="text-xs text-muted-foreground">
        Scores are AI-generated estimates based on the public IELTS band descriptors. They are not official IELTS results and may differ from an examiner&apos;s judgement.
      </p>
    </div>
  );
}
