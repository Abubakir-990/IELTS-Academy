import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { SectionContent } from "@/features/admin/section-content";

/**
 * Rebuilds the editable JSON for a section from the database. Uses the admin's
 * own session: RLS lets admins (only) read answer keys.
 */
export async function loadSectionContent(sectionId: string): Promise<SectionContent & { questionIds: Record<number, string> }> {
  const supabase = await createClient();
  const [{ data: section }, { data: passages }, { data: groups }, { data: questions }] = await Promise.all([
    supabase.from("test_sections").select("title, instructions, duration_minutes").eq("id", sectionId).single(),
    supabase.from("reading_passages").select("id, title, subtitle, body").eq("section_id", sectionId).order("passage_order"),
    supabase.from("question_groups").select("id, passage_id, question_type, instructions, context").eq("section_id", sectionId).order("group_order"),
    supabase.from("questions").select("id, group_id, question_number, prompt").eq("section_id", sectionId).order("question_number"),
  ]);
  const qIds = (questions ?? []).map((q) => q.id as string);
  const gIds = (groups ?? []).map((g) => g.id as string);
  const [{ data: qOptions }, { data: gOptions }, { data: keys }] = await Promise.all([
    qIds.length ? supabase.from("question_options").select("question_id, option_key, content, option_order").in("question_id", qIds).order("option_order") : Promise.resolve({ data: [] }),
    gIds.length ? supabase.from("question_options").select("group_id, option_key, content, option_order").in("group_id", gIds).order("option_order") : Promise.resolve({ data: [] }),
    qIds.length ? supabase.from("question_answers").select("question_id, answers, explanation").in("question_id", qIds) : Promise.resolve({ data: [] }),
  ]);
  const passageIndex = new Map((passages ?? []).map((p, i) => [p.id as string, i]));
  const keyFor = new Map((keys ?? []).map((k) => [k.question_id as string, k as { answers: string[]; explanation: string | null }]));
  const questionIds: Record<number, string> = {};

  const content: SectionContent = {
    title: section?.title ?? "",
    instructions: section?.instructions ?? undefined,
    duration_minutes: section?.duration_minutes ?? null,
    passages: (passages ?? []).map((p) => ({ title: p.title, ...(p.subtitle ? { subtitle: p.subtitle } : {}), body: p.body })),
    groups: (groups ?? []).map((g) => {
      const opts = (gOptions ?? []).filter((o) => o.group_id === g.id).map((o) => [o.option_key, o.content] as [string, string]);
      return {
        type: g.question_type,
        instructions: g.instructions,
        ...(g.passage_id && passageIndex.has(g.passage_id) ? { passage: passageIndex.get(g.passage_id) } : {}),
        ...(g.context && Object.keys(g.context).length ? { context: g.context } : {}),
        ...(opts.length ? { options: opts } : {}),
        questions: (questions ?? [])
          .filter((q) => q.group_id === g.id)
          .map((q) => {
            questionIds[q.question_number] = q.id;
            const own = (qOptions ?? []).filter((o) => o.question_id === q.id).map((o) => [o.option_key, o.content] as [string, string]);
            const key = keyFor.get(q.id);
            return {
              n: q.question_number,
              ...(q.prompt ? { prompt: q.prompt } : {}),
              ...(own.length ? { options: own } : {}),
              answer: key?.answers ?? [],
              ...(key?.explanation ? { explanation: key.explanation } : {}),
            };
          }),
      };
    }) as SectionContent["groups"],
  };
  if (!content.passages?.length) delete content.passages;
  return { ...content, questionIds };
}

/** Starter JSON for an empty section so admins see the expected shape. */
export function sectionTemplate(skill: "listening" | "reading", title: string, start = 1): SectionContent {
  const base = {
    title,
    instructions: skill === "listening" ? `Questions ${start}–${start + 1}` : "You should spend about 20 minutes on this passage.",
    groups: [
      {
        type: "multiple_choice" as const,
        instructions: "Choose the correct letter, A, B or C.",
        questions: [{ n: start, prompt: "Replace with your question", options: [["A", "first option"], ["B", "second option"], ["C", "third option"]] as [string, string][], answer: ["A"], explanation: "Why A is correct" }],
      },
      {
        type: "note_completion" as const,
        instructions: "Complete the notes below. Write ONE WORD ONLY for each answer.",
        context: { title: "Notes", word_limit: "ONE WORD ONLY", template: `Main idea: {{${start + 1}}}` },
        questions: [{ n: start + 1, answer: ["answer"], explanation: "Where the answer comes from" }],
      },
    ],
  };
  return skill === "reading" ? { ...base, passages: [{ title: "Passage title", body: "Write or paste the original passage text here. Separate paragraphs with a blank line. Optional paragraph labels: start a paragraph with [A]." }], groups: base.groups.map((g) => ({ ...g, passage: 0 })) } : base;
}
