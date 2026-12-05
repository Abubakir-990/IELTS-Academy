import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api";
import { assertQuota } from "@/lib/quota";
import { recordActivity } from "@/services/gamification";
import { explainGrammarMistake } from "@/lib/ai/services/assistants";
import { XP } from "@/config/gamification";
import { gradeGrammar, type ExerciseKey } from "@/features/grammar/grade";
import type { Viewer } from "@/lib/auth/session";

interface Exercise {
  id: string;
  type: "choice" | "gap";
  prompt: string;
  options?: string[];
}

async function publishedLesson(slug: string) {
  const admin = createAdminClient();
  const { data: lesson } = await admin.from("grammar_lessons").select("id, slug, title, status, exercises").eq("slug", slug).maybeSingle();
  if (!lesson || lesson.status !== "published") throw new ApiError(404, "Lesson not found.");
  const { data: key } = await admin.from("grammar_answer_keys").select("answers").eq("lesson_id", lesson.id).maybeSingle();
  if (!key) throw new ApiError(500, "This lesson's quiz isn't ready yet.");
  return { lesson: lesson as { id: string; slug: string; title: string; exercises: Exercise[] }, keys: key.answers as Record<string, ExerciseKey> };
}

export async function submitGrammarQuiz(viewer: Viewer, slug: string, answers: Record<string, string>) {
  const { lesson, keys } = await publishedLesson(slug);
  const graded = gradeGrammar(keys, answers);
  const admin = createAdminClient();

  // XP only for the first attempt at this lesson in 24 hours, so retakes can't farm XP.
  const { count: recent } = await admin
    .from("grammar_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", viewer.user.id)
    .eq("lesson_id", lesson.id)
    .gte("created_at", new Date(Date.now() - 86_400_000).toISOString());

  const { data: attempt, error } = await admin
    .from("grammar_attempts")
    .insert({
      user_id: viewer.user.id,
      lesson_id: lesson.id,
      answers: Object.fromEntries(graded.results.map((r) => [r.id, r.given])),
      results: Object.fromEntries(graded.results.map((r) => [r.id, r.correct])),
      score: graded.score,
      total: graded.total,
    })
    .select("id")
    .single();
  if (error || !attempt) throw new ApiError(500, "Could not save your quiz.");

  const perfect = graded.score === graded.total;
  const xp = (recent ?? 0) > 0 ? 0 : XP.grammarQuizBase + (perfect ? XP.grammarPerfectBonus : 0);
  await recordActivity({
    userId: viewer.user.id,
    skill: "grammar",
    sourceType: "grammar",
    sourceId: attempt.id,
    accuracy: graded.total ? (graded.score / graded.total) * 100 : 0,
    minutes: 5,
    xp,
  });
  return { ...graded, xp, attemptId: attempt.id };
}

/** AI explanation for a mistake. The correct answer comes from the server key, never the client. */
export async function explainMistake(viewer: Viewer, input: { slug: string; exerciseId: string; userAnswer: string; language: "en" | "uz" | "ru" }) {
  const { lesson, keys } = await publishedLesson(input.slug);
  const exercise = lesson.exercises.find((e) => e.id === input.exerciseId);
  const key = keys[input.exerciseId];
  if (!exercise || !key) throw new ApiError(404, "Exercise not found.");
  const { count } = await createAdminClient().from("grammar_attempts").select("id", { count: "exact", head: true }).eq("user_id", viewer.user.id).eq("lesson_id", lesson.id);
  if (!count) throw new ApiError(403, "Submit the quiz first to see explanations.");
  await assertQuota(viewer.user.id, viewer.plan, "vocab_ai");
  return explainGrammarMistake({
    userId: viewer.user.id,
    lessonTitle: lesson.title,
    question: `${exercise.prompt}${exercise.options ? ` Options: ${exercise.options.join(" / ")}` : ""}`,
    userAnswer: input.userAnswer || "(no answer)",
    correctAnswer: key.answers[0] ?? "",
    language: input.language,
  });
}
