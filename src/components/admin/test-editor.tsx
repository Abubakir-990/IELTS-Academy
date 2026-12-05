"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";
import { Alert } from "@/components/ui/misc";
import { useAdminAction } from "@/components/admin/use-action";
import { createClient } from "@/lib/supabase/client";
import {
  addSection,
  createTest,
  deleteSection,
  deleteTest,
  registerSectionAudio,
  saveSectionContent,
  setSectionWritingPrompt,
  setTestStatus,
  updateAnswerKey,
  updateAudioTranscript,
  updateTest,
} from "@/features/admin/actions/tests";
import { parseSectionContent } from "@/features/admin/section-content";
import type { TestMetaInput } from "@/features/admin/schemas";

export function TestMetaForm({ testId, initial }: { testId?: string; initial?: TestMetaInput }) {
  const router = useRouter();
  const [v, setV] = useState<TestMetaInput>(
    initial ?? { slug: "", title: "", description: "", testType: "reading", examTrack: "both", difficulty: "medium", minPlan: "free" },
  );
  const { pending, errors, run } = useAdminAction();
  const set = (k: keyof TestMetaInput, value: string) => setV((s) => ({ ...s, [k]: value }));
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (testId) run(() => updateTest(testId, v), { success: "Test saved" });
        else run(() => createTest(v), { success: "Test created", onSuccess: (d) => d && router.push(`/admin/tests/${d.id}`), refresh: false });
      }}
    >
      <Field label="Title" htmlFor="title" error={errors.title}>
        <Input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
      </Field>
      <Field label="Slug (URL id)" htmlFor="slug" error={errors.slug} hint="Lowercase letters, digits and hyphens.">
        <Input id="slug" value={v.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} maxLength={80} />
      </Field>
      <Field label="Description" htmlFor="description" error={errors.description} className="sm:col-span-2">
        <Textarea id="description" rows={2} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />
      </Field>
      <Field label="Type" htmlFor="testType" error={errors.testType}>
        <NativeSelect id="testType" value={v.testType} onChange={(e) => set("testType", e.target.value)}>
          <option value="listening">Listening</option>
          <option value="reading">Reading</option>
          <option value="writing">Writing</option>
          <option value="full">Full mock (listening, reading, writing + speaking session)</option>
        </NativeSelect>
      </Field>
      <Field label="Exam track" htmlFor="examTrack" error={errors.examTrack}>
        <NativeSelect id="examTrack" value={v.examTrack} onChange={(e) => set("examTrack", e.target.value)}>
          <option value="both">Both</option>
          <option value="academic">Academic</option>
          <option value="general">General Training</option>
        </NativeSelect>
      </Field>
      <Field label="Difficulty" htmlFor="difficulty">
        <NativeSelect id="difficulty" value={v.difficulty} onChange={(e) => set("difficulty", e.target.value)}>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </NativeSelect>
      </Field>
      <Field label="Minimum plan" htmlFor="minPlan">
        <NativeSelect id="minPlan" value={v.minPlan} onChange={(e) => set("minPlan", e.target.value)}>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="premium">Premium</option>
        </NativeSelect>
      </Field>
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" loading={pending}>{testId ? "Save details" : "Create test"}</Button>
      </div>
    </form>
  );
}

export function TestStatusControls({ testId, status, hasAttempts }: { testId: string; status: string; hasAttempts: boolean }) {
  const router = useRouter();
  const { pending, run } = useAdminAction();
  const [announce, setAnnounce] = useState(true);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "published" && (
        <>
          <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <input type="checkbox" checked={announce} onChange={(e) => setAnnounce(e.target.checked)} className="accent-primary" /> Notify students
          </label>
          <Button size="sm" loading={pending} onClick={() => run(() => setTestStatus(testId, "published", announce), { success: "Published" })}>Publish</Button>
        </>
      )}
      {status === "published" && <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => setTestStatus(testId, "draft"), { success: "Moved to draft" })}>Unpublish</Button>}
      {status !== "archived" && <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => setTestStatus(testId, "archived"), { success: "Archived" })}>Archive</Button>}
      {!hasAttempts && (
        <Button
          size="sm"
          variant="danger"
          loading={pending}
          onClick={() => {
            if (!window.confirm("Delete this test and all its sections permanently?")) return;
            run(() => deleteTest(testId), { success: "Test deleted", onSuccess: () => router.push("/admin/tests"), refresh: false });
          }}
        >
          <Trash2 /> Delete
        </Button>
      )}
    </div>
  );
}

export function AddSectionButtons({ testId, skills }: { testId: string; skills: ("listening" | "reading" | "writing")[] }) {
  const { pending, run } = useAdminAction();
  return (
    <div className="flex flex-wrap gap-2">
      {skills.map((s) => (
        <Button key={s} size="sm" variant="secondary" loading={pending} onClick={() => run(() => addSection(testId, s), { success: "Section added" })}>
          <Plus /> <span className="capitalize">{s}</span> section
        </Button>
      ))}
    </div>
  );
}

export function DeleteSectionButton({ sectionId, redirectTo }: { sectionId: string; redirectTo: string }) {
  const router = useRouter();
  const { pending, run } = useAdminAction();
  return (
    <Button
      size="sm"
      variant="ghost"
      loading={pending}
      onClick={() => {
        if (!window.confirm("Delete this section and its questions?")) return;
        run(() => deleteSection(sectionId), { success: "Section deleted", onSuccess: () => router.push(redirectTo), refresh: false });
      }}
    >
      <Trash2 /> Delete section
    </Button>
  );
}

/** JSON editor for listening/reading section content. Validates in the browser, then again on the server. */
export function SectionJsonEditor({ sectionId, skill, initialJson, locked }: { sectionId: string; skill: "listening" | "reading"; initialJson: string; locked: boolean }) {
  const [text, setText] = useState(initialJson);
  const [local, setLocal] = useState<string[] | null>(null);
  const { pending, problems, run } = useAdminAction();
  const check = () => {
    const res = parseSectionContent(text, skill);
    setLocal(res.ok ? [] : res.problems);
    return res.ok;
  };
  const shown = problems.length ? problems : local;
  return (
    <div className="space-y-3">
      {locked && (
        <Alert variant="warning" title="Questions are locked">
          Students have attempted this test, so its structure can&apos;t change (that would delete their answers). You can still correct answer keys below.
        </Alert>
      )}
      <Textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setLocal(null);
        }}
        rows={28}
        spellCheck={false}
        className="font-mono text-xs leading-relaxed"
        aria-label="Section content JSON"
        readOnly={locked}
      />
      {shown && (
        shown.length === 0 ? (
          <p className="flex items-center gap-1.5 text-sm text-success"><CheckCircle2 className="size-4" /> Content is valid.</p>
        ) : (
          <Alert variant="danger" title={`${shown.length} problem${shown.length === 1 ? "" : "s"}`}>
            <ul className="list-disc space-y-0.5 pl-5">{shown.map((p, i) => <li key={i}>{p}</li>)}</ul>
          </Alert>
        )
      )}
      {!locked && (
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={check}>Validate</Button>
          <Button loading={pending} onClick={() => check() && run(() => saveSectionContent(sectionId, text), { success: "Section saved" })}>Save section</Button>
        </div>
      )}
    </div>
  );
}

export function AnswerKeyRow({ questionId, number, answers, explanation }: { questionId: string; number: number; answers: string[]; explanation: string }) {
  const [a, setA] = useState(answers.join(" | "));
  const [e, setE] = useState(explanation);
  const { pending, errors, run } = useAdminAction();
  const dirty = a !== answers.join(" | ") || e !== explanation;
  return (
    <tr className="align-top">
      <td className="px-3 py-2 font-medium tabular-nums">{number}</td>
      <td className="px-3 py-2">
        <Input value={a} onChange={(ev) => setA(ev.target.value)} className="h-8 text-sm" aria-label={`Answers for question ${number}`} />
        {errors.answers && <p className="mt-1 text-xs text-danger">{errors.answers}</p>}
      </td>
      <td className="px-3 py-2"><Input value={e} onChange={(ev) => setE(ev.target.value)} className="h-8 text-sm" aria-label={`Explanation for question ${number}`} /></td>
      <td className="px-3 py-2">
        <Button size="sm" variant="secondary" disabled={!dirty} loading={pending} onClick={() => run(() => updateAnswerKey(questionId, { answers: a, explanation: e }), { success: `Q${number} key saved` })}>Save</Button>
      </td>
    </tr>
  );
}

const AUDIO_TYPES = ["audio/mpeg", "audio/mp4", "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm", "audio/aac"];

function audioDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement("audio");
    const url = URL.createObjectURL(file);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(el.duration) ? Math.round(el.duration) : null);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    el.src = url;
  });
}

/** Uploads straight to the private listening-audio bucket with the admin's session, then registers it on the server. */
export function AudioUploader({ testId, sectionId, sectionTitle }: { testId: string; sectionId: string; sectionTitle: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [uploading, setUploading] = useState(false);
  const { pending, run } = useAdminAction();

  const upload = async () => {
    if (!file) return;
    if (!AUDIO_TYPES.includes(file.type)) return toast.error("Use an MP3, M4A, WAV, OGG, WebM or AAC file.");
    if (file.size > 50 * 1024 * 1024) return toast.error("Audio must be 50 MB or smaller.");
    setUploading(true);
    try {
      const safe = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(-60);
      const path = `tests/${testId}/${crypto.randomUUID()}-${safe}`;
      const { error } = await createClient().storage.from("listening-audio").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw new Error(error.message);
      const durationSeconds = await audioDuration(file);
      run(() => registerSectionAudio(sectionId, { path, title: sectionTitle, mimeType: file.type, durationSeconds, transcript }), {
        success: "Audio uploaded",
        onSuccess: () => {
          setFile(null);
          setTranscript("");
          if (input.current) input.current.value = "";
        },
      });
    } catch (e) {
      toast.error(`Upload failed: ${(e as Error).message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <input ref={input} type="file" accept={AUDIO_TYPES.join(",")} onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm" aria-label="Audio file" />
      <Field label="Transcript (shown to students after they submit)" htmlFor={`tr-${sectionId}`}>
        <Textarea id={`tr-${sectionId}`} rows={4} value={transcript} onChange={(e) => setTranscript(e.target.value)} />
      </Field>
      <Button size="sm" onClick={upload} disabled={!file} loading={uploading || pending}><Upload /> Upload audio</Button>
    </div>
  );
}

export function TranscriptEditor({ audioId, initial }: { audioId: string; initial: string }) {
  const [text, setText] = useState(initial);
  const { pending, run } = useAdminAction();
  return (
    <div className="space-y-2">
      <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} aria-label="Transcript" />
      <Button size="sm" variant="secondary" disabled={text === initial} loading={pending} onClick={() => run(() => updateAudioTranscript(audioId, text), { success: "Transcript saved" })}>Save transcript</Button>
    </div>
  );
}

export function WritingPromptPicker({ sectionId, current, prompts, locked }: { sectionId: string; current: string | null; prompts: { id: string; label: string }[]; locked: boolean }) {
  const [value, setValue] = useState(current ?? "");
  const { pending, run } = useAdminAction();
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Field label="Writing prompt" htmlFor={`wp-${sectionId}`} className="min-w-72 flex-1">
        <NativeSelect id={`wp-${sectionId}`} value={value} onChange={(e) => setValue(e.target.value)} disabled={locked}>
          <option value="">Choose a prompt…</option>
          {prompts.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </NativeSelect>
      </Field>
      <Button disabled={!value || value === current || locked} loading={pending} onClick={() => run(() => setSectionWritingPrompt(sectionId, value), { success: "Prompt linked" })}>Link prompt</Button>
    </div>
  );
}
