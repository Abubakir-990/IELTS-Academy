import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { CONTENT_KINDS, isContentKind } from "@/config/admin";
import { GrammarLessonForm, SpeakingTopicForm, VocabularyForm, WritingPromptForm } from "@/components/admin/content-forms";
import { SectionCard } from "@/components/dashboard/widgets";

export const metadata: Metadata = { title: "Edit content" };

const json = (v: unknown) => JSON.stringify(v ?? [], null, 2);

export default async function AdminContentEditPage({ params }: PageProps<"/admin/content/[kind]/[id]">) {
  const { kind, id } = await params;
  if (!isContentKind(kind)) notFound();
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireAdminViewer();
  const supabase = await createClient();
  let row: Record<string, unknown> | null = null;
  if (!isNew) {
    const { data } = await supabase.from(CONTENT_KINDS[kind].table).select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    row = data as Record<string, unknown>;
  }
  const r = row ?? {};
  const editId = isNew ? null : id;
  let form: React.ReactNode;

  if (kind === "writing") {
    form = (
      <WritingPromptForm
        id={editId}
        initial={{
          examTrack: (r.exam_track as "academic" | "general") ?? "academic",
          taskNumber: (r.task_number as 1 | 2) ?? 2,
          taskType: (r.task_type as never) ?? "opinion",
          title: (r.title as string) ?? "",
          prompt: (r.prompt as string) ?? "",
          visualJson: r.visual ? JSON.stringify(r.visual, null, 2) : "",
          sampleAnswer: (r.sample_answer as string) ?? "",
          difficulty: (r.difficulty as "easy" | "medium" | "hard") ?? "medium",
          status: (r.status as "draft" | "published" | "archived") ?? "draft",
        }}
      />
    );
  } else if (kind === "speaking") {
    const cue = (r.cue_card ?? {}) as { task?: string; points?: string[]; ending?: string | null };
    form = (
      <SpeakingTopicForm
        id={editId}
        initial={{
          part: (r.part as 1 | 2 | 3) ?? 1,
          topic: (r.topic as string) ?? "",
          questions: ((r.questions as string[]) ?? []).join("\n"),
          cueTask: cue.task ?? "",
          cuePoints: (cue.points ?? []).join("\n"),
          cueEnding: cue.ending ?? "",
          status: (r.status as "draft" | "published" | "archived") ?? "draft",
        }}
      />
    );
  } else if (kind === "vocabulary") {
    form = (
      <VocabularyForm
        id={editId}
        initial={{
          word: (r.word as string) ?? "",
          partOfSpeech: (r.part_of_speech as string) ?? "",
          definition: (r.definition as string) ?? "",
          example: (r.example as string) ?? "",
          synonyms: ((r.synonyms as string[]) ?? []).join(", "),
          topic: (r.topic as never) ?? "education",
          level: (r.level as never) ?? "B2",
          ipa: (r.ipa as string) ?? "",
          translationUz: (r.translation_uz as string) ?? "",
          translationRu: (r.translation_ru as string) ?? "",
          status: (r.status as "draft" | "published" | "archived") ?? "draft",
        }}
      />
    );
  } else {
    // Admins (only) can read the answer key through RLS.
    const { data: key } = isNew ? { data: null } : await supabase.from("grammar_answer_keys").select("answers").eq("lesson_id", id).maybeSingle();
    const keys = (key?.answers ?? {}) as Record<string, { answers: string[]; explanation?: string | null }>;
    const exercises = ((r.exercises as { id: string; type: string; prompt: string; options?: string[] }[]) ?? []).map((e) => ({
      ...e,
      answers: keys[e.id]?.answers ?? [],
      ...(keys[e.id]?.explanation ? { explanation: keys[e.id]!.explanation } : {}),
    }));
    form = (
      <GrammarLessonForm
        id={editId}
        initial={{
          slug: (r.slug as string) ?? "",
          title: (r.title as string) ?? "",
          topic: (r.topic as string) ?? "",
          level: (r.level as never) ?? "B1",
          summary: (r.summary as string) ?? "",
          explanationEn: (r.explanation_en as string) ?? "",
          explanationUz: (r.explanation_uz as string) ?? "",
          examplesJson: json(r.examples),
          mistakesJson: json(r.common_mistakes),
          exercisesJson: isNew ? json([{ id: "q1", type: "choice", prompt: "She ___ to work every day.", options: ["go", "goes", "going"], answers: ["goes"], explanation: "Third person singular takes -s." }]) : json(exercises),
          sortOrder: (r.sort_order as number) ?? 0,
          status: (r.status as "draft" | "published" | "archived") ?? "draft",
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href={`/admin/content/${kind}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {CONTENT_KINDS[kind].label}</Link>
      <h1 className="text-2xl font-semibold tracking-tight">{isNew ? `New ${CONTENT_KINDS[kind].singular}` : `Edit ${CONTENT_KINDS[kind].singular}`}</h1>
      <SectionCard title="Details">{form}</SectionCard>
    </div>
  );
}
