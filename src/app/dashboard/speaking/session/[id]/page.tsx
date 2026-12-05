import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, Lightbulb } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import { loadSession, publicState } from "@/features/speaking/service";
import { ApiError } from "@/lib/api";
import { isAiConfigured } from "@/lib/server-env";
import { SpeakingRunner } from "@/components/speaking/speaking-runner";
import { EvaluationPoller, RetryEvaluationButton } from "@/components/writing/evaluation-status";
import { Card } from "@/components/ui/card";
import { Alert, Badge, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { formatBand, formatDate } from "@/lib/utils/format";
import type { SpeakingEvaluation } from "@/lib/ai/schemas";

export const metadata: Metadata = { title: "Speaking session" };

const MODE_LABEL = { full: "Full speaking test", part1: "Part 1 practice", part2: "Part 2 practice", part3: "Part 3 practice" } as const;
const CRITERIA = [
  { key: "fluency_coherence", label: "Fluency & Coherence" },
  { key: "lexical_resource", label: "Lexical Resource" },
  { key: "grammatical_range", label: "Grammatical Range & Accuracy" },
  { key: "pronunciation", label: "Pronunciation" },
] as const;

export default async function SpeakingSessionPage({ params }: PageProps<"/dashboard/speaking/session/[id]">) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const viewer = await requireOnboardedViewer();
  const ctx = await loadSession(id, viewer.user.id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const { session } = ctx;
  const aiConfigured = isAiConfigured();

  if (session.status === "in_progress") {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={MODE_LABEL[session.mode]}
          title={ctx.part2 && session.current_part >= 2 ? ctx.part2.topic : ctx.part1?.topic ?? "Speaking practice"}
          description="Find a quiet place. Answer as you would to a real examiner. Questions are read aloud by your browser, and you can turn the voice off."
        />
        <SpeakingRunner initial={publicState(ctx)} aiConfigured={aiConfigured} />
      </div>
    );
  }

  const admin = createAdminClient();
  const [{ data: evaluation }, { data: recs }] = await Promise.all([
    admin.from("speaking_evaluations").select("*").eq("session_id", id).maybeSingle(),
    admin.from("speaking_recordings").select("id, part, turn_index, question, transcript, transcription_status, duration_seconds, storage_path").eq("session_id", id).order("turn_index"),
  ]);
  const paths = (recs ?? []).map((r) => r.storage_path);
  const { data: signed } = paths.length ? await admin.storage.from("speaking-recordings").createSignedUrls(paths, 3600) : { data: [] };
  const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const fb = evaluation?.feedback as (SpeakingEvaluation & { audio_analysed?: boolean }) | undefined;

  return (
    <div className="space-y-6">
      <Link href={session.attempt_id ? `/dashboard/results/${session.attempt_id}` : "/dashboard/speaking"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {session.attempt_id ? "Back to mock result" : "Speaking"}
      </Link>
      <PageHeader
        eyebrow={MODE_LABEL[session.mode]}
        title="Speaking feedback"
        description={[ctx.part1?.topic, ctx.part2?.topic].filter(Boolean).join(" · ")}
        actions={!session.attempt_id && <Button asChild variant="secondary"><Link href="/dashboard/speaking">New session</Link></Button>}
      />

      {session.status === "abandoned" && <Alert variant="info" title="This session was left early">Answers from abandoned sessions aren&apos;t evaluated.</Alert>}
      {aiConfigured && (
        <EvaluationPoller submissionId={id} status={session.status} statusUrl={`/api/speaking/sessions/${id}`} pendingStatuses={["completed", "evaluating"]} />
      )}
      {!aiConfigured && session.status === "completed" && (
        <Alert variant="info" title="AI feedback isn't available">AI evaluation isn&apos;t configured on this server. You can still listen to your recordings below.</Alert>
      )}
      {session.status === "failed" && (
        <Alert variant="danger" title="We couldn't evaluate this session">
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span>Your recordings are saved. You can try the evaluation again.</span>
            <RetryEvaluationButton submissionId={id} url={`/api/speaking/sessions/${id}/evaluate`} />
          </div>
        </Alert>
      )}

      {evaluation && fb && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="p-5">
              <p className="text-sm text-muted-foreground">{session.mode === "full" ? "Estimated band" : `Band for Part ${session.mode.slice(-1)}`}</p>
              <p className="mt-1 text-4xl font-semibold tabular-nums">{formatBand(Number(evaluation.overall_band))}</p>
              <Badge variant="warning" className="mt-2">Unofficial AI estimate</Badge>
              {session.mode !== "full" && <p className="mt-2 text-xs text-muted-foreground">Based on this part only. A full test gives a more reliable estimate.</p>}
            </Card>
            {CRITERIA.map((c) => (
              <Card key={c.key} className="p-5">
                <p className="text-sm text-muted-foreground">{c.label}</p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">{formatBand(Number(evaluation[c.key]))}</p>
              </Card>
            ))}
          </div>
          {evaluation.limitations && <Alert variant="warning" title="Limitations of this estimate">{evaluation.limitations}</Alert>}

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
                  <h3 className="font-semibold">{c.label}</h3>
                  <Badge variant="neutral" className="tabular-nums">{formatBand(Number(evaluation[c.key]))}</Badge>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{fb.criteria[c.key]?.comment}</p>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {fb.grammar_mistakes.length > 0 && (
              <Card className="p-5">
                <h2 className="mb-3 font-semibold">Grammar</h2>
                <ul className="divide-y divide-border text-sm">
                  {fb.grammar_mistakes.map((g, i) => (
                    <li key={i} className="space-y-1 py-2.5">
                      <p><span className="text-danger line-through decoration-danger/60">{g.original}</span> → <span className="font-medium text-success">{g.correction}</span></p>
                      <p className="text-muted-foreground">{g.explanation}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {fb.vocabulary_feedback.length > 0 && (
              <Card className="p-5">
                <h2 className="mb-3 font-semibold">Vocabulary</h2>
                <ul className="divide-y divide-border text-sm">
                  {fb.vocabulary_feedback.map((v, i) => (
                    <li key={i} className="space-y-1 py-2.5">
                      <p><span className="font-medium">{v.original}</span> → {v.better}</p>
                      <p className="text-muted-foreground">{v.explanation}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Card className="space-y-3 p-5">
              <h2 className="font-semibold">Fluency</h2>
              {fb.pauses && <p className="text-sm text-muted-foreground">{fb.pauses}</p>}
              {fb.filler_words.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {fb.filler_words.map((f, i) => <Badge key={i} variant="neutral">&ldquo;{f.word}&rdquo; ×{f.count}</Badge>)}
                </div>
              )}
              {fb.repetition.length > 0 && <p className="text-sm">Repeated: {fb.repetition.map((r) => `${r.word} ×${r.count}`).join(", ")}</p>}
            </Card>
            {fb.pronunciation_observations.length > 0 && (
              <Card className="p-5">
                <h2 className="mb-2 font-semibold">Pronunciation</h2>
                <ul className="list-disc space-y-1 pl-5 text-sm">{fb.pronunciation_observations.map((p, i) => <li key={i}>{p}</li>)}</ul>
                <p className="mt-3 text-xs text-muted-foreground">Accent is never penalised. Feedback focuses on clarity, stress and intonation.</p>
              </Card>
            )}
          </div>
        </>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Your answers</h2>
        {!recs?.length ? (
          <p className="text-sm text-muted-foreground">No recordings in this session.</p>
        ) : (
          <ol className="space-y-3">
            {recs.map((r) => (
              <li key={r.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="neutral">Part {r.part}</Badge>
                  {r.duration_seconds !== null && <span>{Math.round(Number(r.duration_seconds))}s</span>}
                </div>
                <p className="whitespace-pre-line text-sm font-medium">{r.question}</p>
                {urlByPath.get(r.storage_path) && <audio controls preload="none" src={urlByPath.get(r.storage_path)!} className="mt-3 w-full max-w-md" />}
                <p className="mt-2 text-sm text-muted-foreground">
                  {r.transcription_status === "done" ? r.transcript || "(no speech detected)" : r.transcription_status === "failed" ? "Transcription failed." : r.transcription_status === "unavailable" ? "Transcription unavailable." : "Transcribing…"}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="text-xs text-muted-foreground">
        Session {formatDate(session.updated_at)}. Scores are AI-generated estimates based on the public IELTS band descriptors, not official IELTS results.
      </p>
    </div>
  );
}
