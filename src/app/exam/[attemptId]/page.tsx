import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import { getActiveAttempt } from "@/features/tests/attempts";
import { ClientExam } from "@/components/exam/client-exam";
import type { AnswerState } from "@/components/exam/question-renderers";

export const metadata: Metadata = { title: "Test in progress", robots: { index: false } };

export default async function ExamPage({ params }: PageProps<"/exam/[attemptId]">) {
  const { attemptId } = await params;
  if (!z.string().uuid().safeParse(attemptId).success) notFound();
  const viewer = await requireOnboardedViewer();
  const ctx = await getActiveAttempt(attemptId, viewer.user.id);
  if (!ctx) notFound();
  if (ctx.attempt.status !== "in_progress") redirect(`/dashboard/results/${attemptId}`);

  const admin = createAdminClient();
  const [{ data: answers }, { data: writing }] = await Promise.all([
    admin.from("user_answers").select("question_id, answer, is_flagged").eq("attempt_id", attemptId),
    admin.from("writing_submissions").select("prompt_id, content").eq("attempt_id", attemptId),
  ]);
  const initialAnswers: Record<string, AnswerState> = {};
  for (const a of answers ?? []) initialAnswers[a.question_id] = { answer: a.answer, flagged: a.is_flagged };
  const byPrompt = new Map((writing ?? []).map((w) => [w.prompt_id, w.content as string]));
  const initialWriting: Record<string, string> = {};
  for (const s of ctx.sections) if (s.writingPrompt) initialWriting[s.id] = byPrompt.get(s.writingPrompt.id) ?? "";

  return (
    <ClientExam
      key={`${ctx.attempt.progress.current ?? "done"}`}
      attemptId={attemptId}
      testTitle={ctx.test.title}
      mode={ctx.attempt.mode}
      sections={ctx.sections.filter((s) => s.skill !== "speaking")}
      progress={ctx.attempt.progress}
      minutes={ctx.timings.minutes}
      serverNow={new Date().toISOString()}
      initialAnswers={initialAnswers}
      initialWriting={initialWriting}
    />
  );
}
