import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import type {
  GroupContext,
  OptionDTO,
  PassageDTO,
  QuestionGroupDTO,
  QuestionType,
  SectionDTO,
  Skill,
  WritingPromptDTO,
  WritingVisual,
} from "@/types/domain";

export interface TestRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  test_type: "full" | "listening" | "reading" | "writing" | "speaking";
  exam_track: "academic" | "general" | "both";
  difficulty: string;
  status: string;
  min_plan: "free" | "pro" | "premium";
  conversion_table: unknown;
}

export function mapWritingPrompt(row: Record<string, unknown>): WritingPromptDTO {
  return {
    id: row.id as string,
    examTrack: row.exam_track as "academic" | "general",
    taskNumber: Number(row.task_number) as 1 | 2,
    taskType: row.task_type as string,
    title: row.title as string,
    prompt: row.prompt as string,
    visual: (row.visual as WritingVisual | null) ?? null,
    imageUrl: (row.image_url as string | null) ?? null,
    minWords: Number(row.min_words),
    timeMinutes: Number(row.time_minutes),
  };
}

async function audioUrl(audio: { source: string; storage_path: string } | null): Promise<string | null> {
  if (!audio) return null;
  if (audio.source === "public") return audio.storage_path;
  const { data } = await createAdminClient().storage.from("listening-audio").createSignedUrl(audio.storage_path, 60 * 60 * 4);
  return data?.signedUrl ?? null;
}

/**
 * Loads a test as client-safe DTOs. Answer keys are never selected here.
 * Callers must authorise access (published test, or admin) before calling.
 */
export async function loadTestStructure(testId: string): Promise<{ test: TestRow; sections: SectionDTO[] } | null> {
  const admin = createAdminClient();
  const { data: test } = await admin.from("mock_tests").select("*").eq("id", testId).maybeSingle();
  if (!test) return null;
  const { data: sections } = await admin
    .from("test_sections")
    .select("id, skill, section_order, title, instructions, duration_minutes, audio_id, writing_prompt_id")
    .eq("test_id", testId)
    .order("section_order");
  const sectionIds = (sections ?? []).map((s) => s.id);
  if (sectionIds.length === 0) return { test: test as TestRow, sections: [] };

  const audioIds = (sections ?? []).map((s) => s.audio_id).filter(Boolean) as string[];
  const promptIds = (sections ?? []).map((s) => s.writing_prompt_id).filter(Boolean) as string[];
  const [passagesRes, groupsRes, questionsRes, audioRes, promptsRes] = await Promise.all([
    admin.from("reading_passages").select("id, section_id, passage_order, title, subtitle, body").in("section_id", sectionIds).order("passage_order"),
    admin.from("question_groups").select("id, section_id, passage_id, group_order, question_type, instructions, context").in("section_id", sectionIds).order("group_order"),
    admin.from("questions").select("id, group_id, section_id, question_number, prompt, image_url").in("section_id", sectionIds).order("question_number"),
    audioIds.length ? admin.from("listening_audio").select("id, source, storage_path, duration_seconds").in("id", audioIds) : Promise.resolve({ data: [] }),
    promptIds.length ? admin.from("writing_prompts").select("*").in("id", promptIds) : Promise.resolve({ data: [] }),
  ]);
  const groupIds = (groupsRes.data ?? []).map((g) => g.id);
  const questionIds = (questionsRes.data ?? []).map((q) => q.id);
  const [groupOpts, questionOpts] = await Promise.all([
    groupIds.length
      ? admin.from("question_options").select("group_id, option_key, content, option_order").in("group_id", groupIds).order("option_order")
      : Promise.resolve({ data: [] as { group_id: string; option_key: string; content: string }[] }),
    questionIds.length
      ? admin.from("question_options").select("question_id, option_key, content, option_order").in("question_id", questionIds).order("option_order")
      : Promise.resolve({ data: [] as { question_id: string; option_key: string; content: string }[] }),
  ]);

  const optsByGroup = new Map<string, OptionDTO[]>();
  for (const o of (groupOpts.data ?? []) as { group_id: string; option_key: string; content: string }[]) {
    const list = optsByGroup.get(o.group_id) ?? [];
    list.push({ key: o.option_key, content: o.content });
    optsByGroup.set(o.group_id, list);
  }
  const optsByQuestion = new Map<string, OptionDTO[]>();
  for (const o of (questionOpts.data ?? []) as { question_id: string; option_key: string; content: string }[]) {
    const list = optsByQuestion.get(o.question_id) ?? [];
    list.push({ key: o.option_key, content: o.content });
    optsByQuestion.set(o.question_id, list);
  }
  const audioById = new Map(((audioRes.data ?? []) as { id: string; source: string; storage_path: string; duration_seconds: number | null }[]).map((a) => [a.id, a]));
  const promptById = new Map(((promptsRes.data ?? []) as Record<string, unknown>[]).map((p) => [p.id as string, mapWritingPrompt(p)]));

  const out: SectionDTO[] = [];
  for (const s of sections ?? []) {
    const audio = s.audio_id ? audioById.get(s.audio_id) ?? null : null;
    const passages: PassageDTO[] = (passagesRes.data ?? [])
      .filter((p) => p.section_id === s.id)
      .map((p) => ({ id: p.id, order: p.passage_order, title: p.title, subtitle: p.subtitle, body: p.body }));
    const groups: QuestionGroupDTO[] = (groupsRes.data ?? [])
      .filter((g) => g.section_id === s.id)
      .map((g) => ({
        id: g.id,
        order: g.group_order,
        type: g.question_type as QuestionType,
        instructions: g.instructions,
        context: (g.context ?? {}) as GroupContext,
        passageId: g.passage_id,
        options: optsByGroup.get(g.id) ?? [],
        questions: (questionsRes.data ?? [])
          .filter((q) => q.group_id === g.id)
          .map((q) => ({ id: q.id, number: q.question_number, prompt: q.prompt, imageUrl: q.image_url, options: optsByQuestion.get(q.id) ?? [] })),
      }));
    out.push({
      id: s.id,
      skill: s.skill as Skill,
      order: s.section_order,
      title: s.title,
      instructions: s.instructions,
      durationMinutes: s.duration_minutes,
      audio: audio ? { url: (await audioUrl(audio)) ?? "", durationSeconds: audio.duration_seconds } : null,
      passages,
      groups,
      writingPrompt: s.writing_prompt_id ? promptById.get(s.writing_prompt_id) ?? null : null,
    });
  }
  return { test: test as TestRow, sections: out };
}

export { skillTimings, DEFAULT_SKILL_MINUTES, SKILL_ORDER } from "@/features/tests/timing";
