"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { adminAction, audit, zodFieldErrors, type ActionResult } from "@/features/admin/guard";
import {
  grammarLessonSchema,
  speakingTopicSchema,
  vocabularySchema,
  writingPromptSchema,
  type GrammarLessonInput,
  type SpeakingTopicInput,
  type VocabularyInput,
  type WritingPromptInput,
} from "@/features/admin/schemas";

const uuid = z.string().uuid();
const optionalId = z.string().uuid().nullable();

type Kind = "writing" | "speaking" | "vocabulary" | "grammar";
const TABLE: Record<Kind, string> = { writing: "writing_prompts", speaking: "speaking_topics", vocabulary: "vocabulary", grammar: "grammar_lessons" };

function done(kind: Kind) {
  revalidatePath(`/admin/content/${kind}`);
}

export async function saveWritingPrompt(id: string | null, input: WritingPromptInput): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (viewer) => {
    if (!optionalId.safeParse(id).success) return { error: "Invalid prompt." };
    const parsed = writingPromptSchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
    const admin = createAdminClient();
    const res = id
      ? await admin.from("writing_prompts").update(parsed.data).eq("id", id).select("id").single()
      : await admin.from("writing_prompts").insert(parsed.data).select("id").single();
    if (res.error || !res.data) return { error: "Could not save the prompt." };
    await audit(viewer.user.id, id ? "writing_prompt.update" : "writing_prompt.create", "writing_prompt", res.data.id);
    done("writing");
    return { data: { id: res.data.id } };
  });
}

export async function saveSpeakingTopic(id: string | null, input: SpeakingTopicInput): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (viewer) => {
    if (!optionalId.safeParse(id).success) return { error: "Invalid topic." };
    const parsed = speakingTopicSchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
    const admin = createAdminClient();
    const res = id
      ? await admin.from("speaking_topics").update(parsed.data).eq("id", id).select("id").single()
      : await admin.from("speaking_topics").insert(parsed.data).select("id").single();
    if (res.error || !res.data) return { error: "Could not save the topic." };
    await audit(viewer.user.id, id ? "speaking_topic.update" : "speaking_topic.create", "speaking_topic", res.data.id);
    done("speaking");
    return { data: { id: res.data.id } };
  });
}

export async function saveVocabulary(id: string | null, input: VocabularyInput): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (viewer) => {
    if (!optionalId.safeParse(id).success) return { error: "Invalid word." };
    const parsed = vocabularySchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
    const admin = createAdminClient();
    const res = id
      ? await admin.from("vocabulary").update(parsed.data).eq("id", id).select("id").single()
      : await admin.from("vocabulary").insert(parsed.data).select("id").single();
    if (res.error?.code === "23505") return { fieldErrors: { word: "This word with this part of speech already exists." } };
    if (res.error || !res.data) return { error: "Could not save the word." };
    await audit(viewer.user.id, id ? "vocabulary.update" : "vocabulary.create", "vocabulary", res.data.id, { word: parsed.data.word });
    done("vocabulary");
    return { data: { id: res.data.id } };
  });
}

/** Lesson and answer key are saved together; the public exercise list never carries answers. */
export async function saveGrammarLesson(id: string | null, input: GrammarLessonInput): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (viewer) => {
    if (!optionalId.safeParse(id).success) return { error: "Invalid lesson." };
    const parsed = grammarLessonSchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
    const admin = createAdminClient();
    const res = id
      ? await admin.from("grammar_lessons").update(parsed.data.lesson).eq("id", id).select("id").single()
      : await admin.from("grammar_lessons").insert(parsed.data.lesson).select("id").single();
    if (res.error?.code === "23505") return { fieldErrors: { slug: "This slug is already used." } };
    if (res.error || !res.data) return { error: "Could not save the lesson." };
    const { error: keyError } = await admin.from("grammar_answer_keys").upsert({ lesson_id: res.data.id, answers: parsed.data.keys });
    if (keyError) return { error: "The lesson was saved but its answer key was not. Save again." };
    await audit(viewer.user.id, id ? "grammar_lesson.update" : "grammar_lesson.create", "grammar_lesson", res.data.id);
    done("grammar");
    return { data: { id: res.data.id } };
  });
}

export async function setContentStatus(kind: Kind, id: string, status: "draft" | "published" | "archived"): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!(kind in TABLE) || !uuid.safeParse(id).success || !["draft", "published", "archived"].includes(status)) return { error: "Invalid request." };
    const { error } = await createAdminClient().from(TABLE[kind]).update({ status }).eq("id", id);
    if (error) return { error: "Could not change the status." };
    await audit(viewer.user.id, `${kind}.${status}`, kind, id);
    done(kind);
    return {};
  });
}

// Student data that would be lost (cascade) or orphaned by a hard delete.
const REFERENCES: Record<Kind, { table: string; column: string }[]> = {
  writing: [], // FKs are ON DELETE RESTRICT; the database refuses.
  speaking: [
    { table: "speaking_sessions", column: "part1_topic_id" },
    { table: "speaking_sessions", column: "part2_topic_id" },
  ],
  vocabulary: [
    { table: "user_vocabulary", column: "vocabulary_id" },
    { table: "word_list_items", column: "vocabulary_id" },
  ],
  grammar: [{ table: "grammar_attempts", column: "lesson_id" }],
};

/** Hard delete only when no student data references the item; otherwise archive. */
export async function deleteContent(kind: Kind, id: string): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!(kind in TABLE) || !uuid.safeParse(id).success) return { error: "Invalid request." };
    const admin = createAdminClient();
    for (const ref of REFERENCES[kind]) {
      const { count } = await admin.from(ref.table).select(ref.column, { count: "exact", head: true }).eq(ref.column, id);
      if (count) return { error: "Students have used this item. Archive it instead so their history is kept." };
    }
    const { error } = await admin.from(TABLE[kind]).delete().eq("id", id);
    if (error) return { error: "This item is in use (by tests or students' history). Archive it instead." };
    await audit(viewer.user.id, `${kind}.delete`, kind, id);
    done(kind);
    return {};
  });
}
