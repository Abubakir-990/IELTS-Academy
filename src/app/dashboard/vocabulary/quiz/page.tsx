import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { VOCAB_COLS, VOCAB_TOPICS, getUserStates, shuffle, toCard } from "@/features/vocabulary/queries";
import { VocabQuiz } from "@/components/vocabulary/flashcards";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Vocabulary quiz" };

export default async function VocabularyQuizPage({ searchParams }: PageProps<"/dashboard/vocabulary/quiz">) {
  const viewer = await requireOnboardedViewer();
  const sp = await searchParams;
  const topic = typeof sp.topic === "string" && (VOCAB_TOPICS as readonly string[]).includes(sp.topic) ? sp.topic : null;
  const supabase = await createClient();
  let query = supabase.from("vocabulary").select(VOCAB_COLS).eq("status", "published");
  if (topic) query = query.eq("topic", topic);
  const [{ data }, states] = await Promise.all([query, getUserStates(viewer.user.id)]);
  const all = (data ?? []).map((v) => toCard(v, states.get(v.id)));
  // Prefer words already being learned, then fill with new ones; 10 questions.
  const learning = all.filter((c) => c.state.repetitions > 0 && c.state.status !== "mastered");
  const rest = all.filter((c) => !learning.includes(c));
  const pick = [...shuffle(learning), ...shuffle(rest)].slice(0, 10);
  return (
    <div className="space-y-6">
      <Link href="/dashboard/vocabulary" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Vocabulary</Link>
      <PageHeader eyebrow="Quiz" title={`Vocabulary quiz${topic ? ` · ${topic[0]!.toUpperCase()}${topic.slice(1)}` : ""}`} description="Choose the word that matches each definition. Your answers update your review schedule." />
      <VocabQuiz key={pick.map((c) => c.id).join()} cards={pick} pool={all.map((c) => c.word)} />
    </div>
  );
}
