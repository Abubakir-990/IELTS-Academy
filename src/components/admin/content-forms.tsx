"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";
import { useAdminAction } from "@/components/admin/use-action";
import { deleteContent, saveGrammarLesson, saveSpeakingTopic, saveVocabulary, saveWritingPrompt, setContentStatus } from "@/features/admin/actions/content";
import { TASK1_ACADEMIC, TASK1_GENERAL, TASK2_TYPES, VOCAB_TOPICS, type GrammarLessonInput, type SpeakingTopicInput, type VocabularyInput, type WritingPromptInput } from "@/features/admin/schemas";
import { TASK_TYPE_LABELS } from "@/config/writing";

type Kind = "writing" | "speaking" | "vocabulary" | "grammar";
type Status = "draft" | "published" | "archived";

function StatusSelect({ value, onChange }: { value: Status; onChange: (s: Status) => void }) {
  return (
    <Field label="Status" htmlFor="status">
      <NativeSelect id="status" value={value} onChange={(e) => onChange(e.target.value as Status)}>
        <option value="draft">Draft</option>
        <option value="published">Published</option>
        <option value="archived">Archived</option>
      </NativeSelect>
    </Field>
  );
}

function useSave(kind: Kind) {
  const router = useRouter();
  const action = useAdminAction();
  const save = <T,>(fn: () => Promise<{ error?: string; fieldErrors?: Record<string, string>; data?: { id: string } }>, isNew: boolean) =>
    action.run(fn as () => Promise<{ data?: T }>, {
      success: "Saved",
      onSuccess: (d) => {
        const id = (d as { id: string } | undefined)?.id;
        if (isNew && id) router.replace(`/admin/content/${kind}/${id}`);
      },
    });
  return { ...action, save };
}

export function WritingPromptForm({ id, initial }: { id: string | null; initial: WritingPromptInput }) {
  const [v, setV] = useState(initial);
  const { pending, errors, save } = useSave("writing");
  const set = <K extends keyof WritingPromptInput>(k: K, value: WritingPromptInput[K]) => setV((s) => ({ ...s, [k]: value }));
  const types = Number(v.taskNumber) === 2 ? TASK2_TYPES : v.examTrack === "academic" ? TASK1_ACADEMIC : TASK1_GENERAL;
  return (
    <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save(() => saveWritingPrompt(id, v), !id); }}>
      <Field label="Exam" htmlFor="examTrack">
        <NativeSelect id="examTrack" value={v.examTrack} onChange={(e) => set("examTrack", e.target.value as "academic" | "general")}>
          <option value="academic">Academic</option>
          <option value="general">General Training</option>
        </NativeSelect>
      </Field>
      <Field label="Task" htmlFor="taskNumber">
        <NativeSelect id="taskNumber" value={String(v.taskNumber)} onChange={(e) => set("taskNumber", Number(e.target.value) as 1 | 2)}>
          <option value="1">Task 1</option>
          <option value="2">Task 2</option>
        </NativeSelect>
      </Field>
      <Field label="Task type" htmlFor="taskType" error={errors.taskType}>
        <NativeSelect id="taskType" value={v.taskType} onChange={(e) => set("taskType", e.target.value as WritingPromptInput["taskType"])}>
          {!types.includes(v.taskType as never) && <option value={v.taskType}>Choose…</option>}
          {types.map((t) => <option key={t} value={t}>{TASK_TYPE_LABELS[t] ?? t}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Title" htmlFor="title" error={errors.title} className="sm:col-span-3">
        <Input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
      </Field>
      <Field label="Prompt" htmlFor="prompt" error={errors.prompt} className="sm:col-span-3">
        <Textarea id="prompt" rows={6} value={v.prompt} onChange={(e) => set("prompt", e.target.value)} maxLength={4000} />
      </Field>
      <Field label="Visual (JSON)" htmlFor="visualJson" error={errors.visualJson} hint='Academic Task 1 only. Kinds: line, bar, pie, table, process, map. Example: {"kind":"bar","title":"…","categories":["A","B"],"series":[{"name":"2020","values":[1,2]}]}' className="sm:col-span-3">
        <Textarea id="visualJson" rows={8} value={v.visualJson} onChange={(e) => set("visualJson", e.target.value)} className="font-mono text-xs" spellCheck={false} />
      </Field>
      <Field label="Model answer (optional)" htmlFor="sampleAnswer" error={errors.sampleAnswer} hint="Shown to students after they submit. Write it yourself; don't copy published answers." className="sm:col-span-3">
        <Textarea id="sampleAnswer" rows={8} value={v.sampleAnswer} onChange={(e) => set("sampleAnswer", e.target.value)} maxLength={8000} />
      </Field>
      <Field label="Difficulty" htmlFor="difficulty">
        <NativeSelect id="difficulty" value={v.difficulty} onChange={(e) => set("difficulty", e.target.value as "easy" | "medium" | "hard")}>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </NativeSelect>
      </Field>
      <StatusSelect value={v.status as Status} onChange={(s) => set("status", s)} />
      <div className="flex items-end justify-end"><Button type="submit" loading={pending}>Save prompt</Button></div>
    </form>
  );
}

export function SpeakingTopicForm({ id, initial }: { id: string | null; initial: SpeakingTopicInput }) {
  const [v, setV] = useState(initial);
  const { pending, errors, save } = useSave("speaking");
  const set = <K extends keyof SpeakingTopicInput>(k: K, value: SpeakingTopicInput[K]) => setV((s) => ({ ...s, [k]: value }));
  const part = Number(v.part);
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(() => saveSpeakingTopic(id, v), !id); }}>
      <Field label="Part" htmlFor="part">
        <NativeSelect id="part" value={String(v.part)} onChange={(e) => set("part", Number(e.target.value) as 1 | 2 | 3)}>
          <option value="1">Part 1 – interview</option>
          <option value="2">Part 2 – long turn (cue card)</option>
          <option value="3">Part 3 – discussion</option>
        </NativeSelect>
      </Field>
      <Field label="Topic" htmlFor="topic" error={errors.topic}>
        <Input id="topic" value={v.topic} onChange={(e) => set("topic", e.target.value)} maxLength={120} />
      </Field>
      {part === 2 ? (
        <>
          <Field label="Cue card task" htmlFor="cueTask" error={errors.cueTask} hint="e.g. Describe a place you visited that surprised you." className="sm:col-span-2">
            <Input id="cueTask" value={v.cueTask} onChange={(e) => set("cueTask", e.target.value)} maxLength={300} />
          </Field>
          <Field label="Bullet points (one per line)" htmlFor="cuePoints" error={errors.cuePoints} className="sm:col-span-2">
            <Textarea id="cuePoints" rows={4} value={v.cuePoints} onChange={(e) => set("cuePoints", e.target.value)} />
          </Field>
          <Field label="Closing line" htmlFor="cueEnding" hint="e.g. and explain why it surprised you." className="sm:col-span-2">
            <Input id="cueEnding" value={v.cueEnding} onChange={(e) => set("cueEnding", e.target.value)} maxLength={300} />
          </Field>
        </>
      ) : (
        <Field label="Questions (one per line)" htmlFor="questions" error={errors.questions} className="sm:col-span-2">
          <Textarea id="questions" rows={8} value={v.questions} onChange={(e) => set("questions", e.target.value)} />
        </Field>
      )}
      <StatusSelect value={v.status as Status} onChange={(s) => set("status", s)} />
      <div className="flex items-end justify-end"><Button type="submit" loading={pending}>Save topic</Button></div>
    </form>
  );
}

export function VocabularyForm({ id, initial }: { id: string | null; initial: VocabularyInput }) {
  const [v, setV] = useState(initial);
  const { pending, errors, save } = useSave("vocabulary");
  const set = <K extends keyof VocabularyInput>(k: K, value: VocabularyInput[K]) => setV((s) => ({ ...s, [k]: value }));
  return (
    <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save(() => saveVocabulary(id, v), !id); }}>
      <Field label="Word" htmlFor="word" error={errors.word}><Input id="word" value={v.word} onChange={(e) => set("word", e.target.value)} maxLength={80} /></Field>
      <Field label="Part of speech" htmlFor="pos"><Input id="pos" value={v.partOfSpeech} onChange={(e) => set("partOfSpeech", e.target.value)} maxLength={30} placeholder="noun, verb…" /></Field>
      <Field label="IPA" htmlFor="ipa"><Input id="ipa" value={v.ipa} onChange={(e) => set("ipa", e.target.value)} maxLength={80} /></Field>
      <Field label="Definition" htmlFor="definition" error={errors.definition} className="sm:col-span-3"><Textarea id="definition" rows={2} value={v.definition} onChange={(e) => set("definition", e.target.value)} maxLength={500} /></Field>
      <Field label="Example sentence" htmlFor="example" className="sm:col-span-3"><Textarea id="example" rows={2} value={v.example} onChange={(e) => set("example", e.target.value)} maxLength={500} /></Field>
      <Field label="Synonyms (comma-separated)" htmlFor="synonyms" className="sm:col-span-3"><Input id="synonyms" value={v.synonyms} onChange={(e) => set("synonyms", e.target.value)} maxLength={500} /></Field>
      <Field label="Uzbek" htmlFor="uz"><Input id="uz" value={v.translationUz} onChange={(e) => set("translationUz", e.target.value)} maxLength={200} /></Field>
      <Field label="Russian" htmlFor="ru"><Input id="ru" value={v.translationRu} onChange={(e) => set("translationRu", e.target.value)} maxLength={200} /></Field>
      <Field label="Topic" htmlFor="topic">
        <NativeSelect id="topic" value={v.topic} onChange={(e) => set("topic", e.target.value as VocabularyInput["topic"])}>
          {VOCAB_TOPICS.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Level" htmlFor="level">
        <NativeSelect id="level" value={v.level} onChange={(e) => set("level", e.target.value as VocabularyInput["level"])}>
          {(["A1", "A2", "B1", "B2", "C1", "C2"] as const).map((l) => <option key={l} value={l}>{l}</option>)}
        </NativeSelect>
      </Field>
      <StatusSelect value={v.status as Status} onChange={(s) => set("status", s)} />
      <div className="flex items-end justify-end"><Button type="submit" loading={pending}>Save word</Button></div>
    </form>
  );
}

export function GrammarLessonForm({ id, initial }: { id: string | null; initial: GrammarLessonInput }) {
  const [v, setV] = useState(initial);
  const { pending, errors, save } = useSave("grammar");
  const set = <K extends keyof GrammarLessonInput>(k: K, value: GrammarLessonInput[K]) => setV((s) => ({ ...s, [k]: value }));
  return (
    <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save(() => saveGrammarLesson(id, v), !id); }}>
      <Field label="Title" htmlFor="title" error={errors.title} className="sm:col-span-2"><Input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} /></Field>
      <Field label="Slug" htmlFor="slug" error={errors.slug}><Input id="slug" value={v.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} /></Field>
      <Field label="Topic" htmlFor="topic" error={errors.topic}><Input id="topic" value={v.topic} onChange={(e) => set("topic", e.target.value)} /></Field>
      <Field label="Level" htmlFor="level">
        <NativeSelect id="level" value={v.level} onChange={(e) => set("level", e.target.value as GrammarLessonInput["level"])}>
          {(["A1", "A2", "B1", "B2", "C1", "C2"] as const).map((l) => <option key={l} value={l}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Sort order" htmlFor="sortOrder"><Input id="sortOrder" type="number" min={0} value={String(v.sortOrder)} onChange={(e) => set("sortOrder", Number(e.target.value))} /></Field>
      <Field label="Summary" htmlFor="summary" error={errors.summary} className="sm:col-span-3"><Input id="summary" value={v.summary} onChange={(e) => set("summary", e.target.value)} maxLength={500} /></Field>
      <Field label="Explanation (English)" htmlFor="en" error={errors.explanationEn} className="sm:col-span-3"><Textarea id="en" rows={8} value={v.explanationEn} onChange={(e) => set("explanationEn", e.target.value)} /></Field>
      <Field label="Explanation (Uzbek, optional)" htmlFor="uz" className="sm:col-span-3"><Textarea id="uz" rows={6} value={v.explanationUz} onChange={(e) => set("explanationUz", e.target.value)} /></Field>
      <Field label="Examples (JSON)" htmlFor="examples" error={errors.examplesJson} hint='[{"sentence":"…","note":"…"}]' className="sm:col-span-3">
        <Textarea id="examples" rows={5} value={v.examplesJson} onChange={(e) => set("examplesJson", e.target.value)} className="font-mono text-xs" spellCheck={false} />
      </Field>
      <Field label="Common mistakes (JSON)" htmlFor="mistakes" error={errors.mistakesJson} hint='[{"wrong":"…","right":"…","why":"…"}]' className="sm:col-span-3">
        <Textarea id="mistakes" rows={5} value={v.mistakesJson} onChange={(e) => set("mistakesJson", e.target.value)} className="font-mono text-xs" spellCheck={false} />
      </Field>
      <Field label="Exercises with answers (JSON)" htmlFor="exercises" error={errors.exercisesJson} hint='[{"id":"q1","type":"choice|gap","prompt":"…","options":["…"],"answers":["…"],"explanation":"…"}] — answers are stored separately and never sent to students before they submit.' className="sm:col-span-3">
        <Textarea id="exercises" rows={12} value={v.exercisesJson} onChange={(e) => set("exercisesJson", e.target.value)} className="font-mono text-xs" spellCheck={false} />
      </Field>
      <StatusSelect value={v.status as Status} onChange={(s) => set("status", s)} />
      <div className="flex items-end justify-end sm:col-span-2"><Button type="submit" loading={pending}>Save lesson</Button></div>
    </form>
  );
}

export function ContentRowActions({ kind, id, status }: { kind: Kind; id: string; status: Status }) {
  const { pending, run } = useAdminAction();
  return (
    <div className="flex justify-end gap-1">
      {status !== "published" && <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => setContentStatus(kind, id, "published"), { success: "Published" })}>Publish</Button>}
      {status === "published" && <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => setContentStatus(kind, id, "archived"), { success: "Archived" })}>Archive</Button>}
      <Button
        size="sm"
        variant="ghost"
        className="text-danger"
        loading={pending}
        onClick={() => {
          if (window.confirm("Delete permanently? Items that students have used can only be archived.")) run(() => deleteContent(kind, id), { success: "Deleted" });
        }}
      >
        Delete
      </Button>
    </div>
  );
}
