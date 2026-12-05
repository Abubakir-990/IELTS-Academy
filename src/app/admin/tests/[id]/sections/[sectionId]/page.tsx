import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { loadSectionContent, sectionTemplate } from "@/features/admin/queries";
import { AnswerKeyRow, AudioUploader, DeleteSectionButton, SectionJsonEditor, TranscriptEditor, WritingPromptPicker } from "@/components/admin/test-editor";
import { SectionCard } from "@/components/dashboard/widgets";
import { TASK_TYPE_LABELS } from "@/config/writing";

export const metadata: Metadata = { title: "Edit section" };

export default async function AdminSectionPage({ params }: PageProps<"/admin/tests/[id]/sections/[sectionId]">) {
  const { id, sectionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(sectionId)) notFound();
  await requireAdminViewer();
  const supabase = await createClient();
  const [{ data: section }, { data: test }, { count: attempts }] = await Promise.all([
    supabase.from("test_sections").select("id, test_id, skill, title, section_order, audio_id, writing_prompt_id, listening_audio(id, storage_path, source, transcript, duration_seconds)").eq("id", sectionId).eq("test_id", id).maybeSingle(),
    supabase.from("mock_tests").select("title, exam_track").eq("id", id).maybeSingle(),
    supabase.from("test_attempts").select("id", { count: "exact", head: true }).eq("test_id", id),
  ]);
  if (!section || !test) notFound();
  const locked = (attempts ?? 0) > 0;
  const back = `/admin/tests/${id}`;

  const header = (
    <>
      <Link href={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {test.title}</Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{section.title}</h1>
          <p className="text-sm capitalize text-muted-foreground">{section.skill} section {section.section_order}</p>
        </div>
        {!locked && <DeleteSectionButton sectionId={sectionId} redirectTo={back} />}
      </header>
    </>
  );

  if (section.skill === "writing") {
    let pq = supabase.from("writing_prompts").select("id, title, task_number, task_type, exam_track, status").neq("status", "archived").order("task_number");
    if (test.exam_track !== "both") pq = pq.eq("exam_track", test.exam_track);
    const { data: prompts } = await pq;
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        {header}
        <SectionCard title="Prompt" description="Writing sections use a prompt from the writing library. Manage prompts under Content → Writing.">
          <WritingPromptPicker
            sectionId={sectionId}
            current={section.writing_prompt_id}
            locked={locked}
            prompts={(prompts ?? []).map((p) => ({ id: p.id, label: `Task ${p.task_number} · ${TASK_TYPE_LABELS[p.task_type] ?? p.task_type} · ${p.title} (${p.exam_track}${p.status === "draft" ? ", draft" : ""})` }))}
          />
        </SectionCard>
      </div>
    );
  }

  const skill = section.skill as "listening" | "reading";
  const content = await loadSectionContent(sectionId);
  const { questionIds, ...editable } = content;
  const hasQuestions = Object.keys(questionIds).length > 0;
  const json = JSON.stringify(hasQuestions ? editable : sectionTemplate(skill, section.title), null, 2);
  const audio = (Array.isArray(section.listening_audio) ? section.listening_audio[0] : section.listening_audio) as { id: string; storage_path: string; source: string; transcript: string | null; duration_seconds: number | null } | null;
  let audioUrl: string | null = null;
  if (audio) {
    audioUrl = audio.source === "public" ? audio.storage_path : (await createAdminClient().storage.from("listening-audio").createSignedUrl(audio.storage_path, 3600)).data?.signedUrl ?? null;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {header}
      {skill === "listening" && (
        <SectionCard title="Audio" description="Students hear the recording once in exam mode. Use original recordings only.">
          {audio && (
            <div className="mb-4 space-y-3">
              {audioUrl && <audio controls preload="none" src={audioUrl} className="w-full" />}
              <p className="text-xs text-muted-foreground">{audio.duration_seconds ? `${Math.floor(audio.duration_seconds / 60)}:${String(audio.duration_seconds % 60).padStart(2, "0")} · ` : ""}{audio.storage_path}</p>
              <TranscriptEditor audioId={audio.id} initial={audio.transcript ?? ""} />
            </div>
          )}
          {!locked && (
            <details open={!audio}>
              <summary className="cursor-pointer text-sm font-medium">{audio ? "Replace audio" : "Upload audio"}</summary>
              <div className="pt-3"><AudioUploader testId={id} sectionId={sectionId} sectionTitle={`${test.title} – ${section.title}`} /></div>
            </details>
          )}
        </SectionCard>
      )}

      <SectionCard
        title="Questions (JSON)"
        description={hasQuestions ? "Edit and save to replace this section's passages, questions, options and answer keys in one step." : "This section is empty. A starter template is shown; replace it with your content."}
      >
        <SectionJsonEditor sectionId={sectionId} skill={skill} initialJson={json} locked={locked} />
        <details className="mt-4 text-sm text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">Format reference</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li><code>groups[].type</code>: multiple_choice, multiple_choice_multi, matching, map_labelling, plan_labelling, form_completion, note_completion, table_completion, sentence_completion, summary_completion, flow_chart_completion, diagram_labelling, short_answer, true_false_not_given, yes_no_not_given, matching_headings, matching_information, matching_features, matching_sentence_endings.</li>
            <li>Gap-fill groups put gaps in <code>context.template</code>, <code>context.steps</code> (flow chart) or <code>context.table</code> as <code>{"{{n}}"}</code>, where n is the question number.</li>
            <li>Options are <code>[key, text]</code> pairs, either per question or shared by the group (matching lists, word boxes).</li>
            <li><code>answer</code> is a list of accepted answers (alternatives such as spellings). Matching is case-insensitive.</li>
            <li>Reading groups refer to a passage with <code>passage</code> (0 = first passage).</li>
          </ul>
        </details>
      </SectionCard>

      {hasQuestions && (
        <SectionCard title="Answer keys" description="Separate alternative answers with |. Corrections apply to new submissions; existing scores aren't recalculated.">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="px-3 py-1.5 font-medium">Q</th><th className="px-3 py-1.5 font-medium">Accepted answers</th><th className="px-3 py-1.5 font-medium">Explanation</th><th /></tr>
              </thead>
              <tbody>
                {editable.groups.flatMap((g) => g.questions).map((q) => (
                  <AnswerKeyRow key={q.n} questionId={questionIds[q.n]!} number={q.n} answers={q.answer} explanation={q.explanation ?? ""} />
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
