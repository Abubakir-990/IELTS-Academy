"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { notifyMany } from "@/services/notifications";
import { adminAction, audit, zodFieldErrors, type ActionResult } from "@/features/admin/guard";
import { answerKeySchema, testMetaSchema, type TestMetaInput } from "@/features/admin/schemas";
import { parseSectionContent } from "@/features/admin/section-content";

const uuid = z.string().uuid();

async function attemptCount(testId: string): Promise<number> {
  const { count } = await createAdminClient().from("test_attempts").select("id", { count: "exact", head: true }).eq("test_id", testId);
  return count ?? 0;
}

function metaRow(v: z.output<typeof testMetaSchema>) {
  return { slug: v.slug, title: v.title, description: v.description || null, test_type: v.testType, exam_track: v.examTrack, difficulty: v.difficulty, min_plan: v.minPlan };
}

export async function createTest(input: TestMetaInput): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (viewer) => {
    const parsed = testMetaSchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
    const { data, error } = await createAdminClient()
      .from("mock_tests")
      .insert({ ...metaRow(parsed.data), status: "draft", created_by: viewer.user.id })
      .select("id")
      .single();
    if (error?.code === "23505") return { fieldErrors: { slug: "This slug is already used." } };
    if (error || !data) return { error: "Could not create the test." };
    await audit(viewer.user.id, "test.create", "test", data.id, { slug: parsed.data.slug });
    revalidatePath("/admin/tests");
    return { data: { id: data.id } };
  });
}

export async function updateTest(testId: string, input: TestMetaInput): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(testId).success) return { error: "Invalid test." };
    const parsed = testMetaSchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
    const { data: current } = await createAdminClient().from("mock_tests").select("test_type").eq("id", testId).maybeSingle();
    if (!current) return { error: "Test not found." };
    if (current.test_type !== parsed.data.testType && (await attemptCount(testId)) > 0) {
      return { fieldErrors: { testType: "The test type can't change after students have attempted it." } };
    }
    const { error } = await createAdminClient().from("mock_tests").update(metaRow(parsed.data)).eq("id", testId);
    if (error?.code === "23505") return { fieldErrors: { slug: "This slug is already used." } };
    if (error) return { error: "Could not save the test." };
    await audit(viewer.user.id, "test.update", "test", testId);
    revalidatePath(`/admin/tests/${testId}`);
    return {};
  });
}

/** Publishing checks that every section has content (and audio / a prompt where needed). */
export async function setTestStatus(testId: string, status: "draft" | "published" | "archived", announce = false): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(testId).success || !["draft", "published", "archived"].includes(status)) return { error: "Invalid request." };
    const admin = createAdminClient();
    const { data: test } = await admin.from("mock_tests").select("id, title, status, test_type, published_at").eq("id", testId).maybeSingle();
    if (!test) return { error: "Test not found." };
    if (status === "published") {
      const { data: sections } = await admin.from("test_sections").select("id, skill, title, audio_id, writing_prompt_id").eq("test_id", testId);
      if (!sections?.length) return { error: "Add at least one section before publishing." };
      for (const s of sections) {
        if (s.skill === "writing") {
          if (!s.writing_prompt_id) return { error: `"${s.title}" needs a writing prompt.` };
          continue;
        }
        const { count } = await admin.from("questions").select("id", { count: "exact", head: true }).eq("section_id", s.id);
        if (!count) return { error: `"${s.title}" has no questions yet.` };
        if (s.skill === "listening" && !s.audio_id) return { error: `"${s.title}" needs audio.` };
      }
    }
    const { error } = await admin
      .from("mock_tests")
      .update({ status, published_at: status === "published" ? (test.published_at ?? new Date().toISOString()) : test.published_at })
      .eq("id", testId);
    if (error) return { error: "Could not change the status." };
    await audit(viewer.user.id, `test.${status}`, "test", testId);
    if (status === "published" && announce && test.status !== "published") {
      const ids = await activeStudentIds();
      await notifyMany(ids, "new_test", `New test: ${test.title}`, "A new practice test is available.", test.test_type === "full" ? "/dashboard/mock-tests" : `/dashboard/${test.test_type}`);
    }
    revalidatePath("/admin/tests");
    revalidatePath(`/admin/tests/${testId}`);
    return {};
  });
}

async function activeStudentIds(): Promise<string[]> {
  const admin = createAdminClient();
  const ids: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await admin.from("profiles").select("id").eq("is_suspended", false).eq("onboarding_completed", true).order("id").range(from, from + 999);
    ids.push(...(data ?? []).map((r) => r.id as string));
    if (!data || data.length < 1000) break;
  }
  return ids;
}

export async function deleteTest(testId: string): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(testId).success) return { error: "Invalid test." };
    if ((await attemptCount(testId)) > 0) return { error: "Students have attempted this test. Archive it instead so their results are kept." };
    const { error } = await createAdminClient().from("mock_tests").delete().eq("id", testId);
    if (error) return { error: "Could not delete the test." };
    await audit(viewer.user.id, "test.delete", "test", testId);
    revalidatePath("/admin/tests");
    return {};
  });
}

const SKILLS_FOR_TYPE: Record<string, string[]> = {
  full: ["listening", "reading", "writing"],
  listening: ["listening"],
  reading: ["reading"],
  writing: ["writing"],
};

export async function addSection(testId: string, skill: "listening" | "reading" | "writing"): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(testId).success) return { error: "Invalid test." };
    const admin = createAdminClient();
    const { data: test } = await admin.from("mock_tests").select("test_type").eq("id", testId).maybeSingle();
    if (!test) return { error: "Test not found." };
    if (!SKILLS_FOR_TYPE[test.test_type]?.includes(skill)) return { error: `A ${test.test_type} test can't have a ${skill} section.` };
    if ((await attemptCount(testId)) > 0) return { error: "Students have attempted this test; its structure is locked." };
    const { data: last } = await admin.from("test_sections").select("section_order").eq("test_id", testId).order("section_order", { ascending: false }).limit(1).maybeSingle();
    const order = (last?.section_order ?? 0) + 1;
    if (order > 20) return { error: "A test can have at most 20 sections." };
    const sameSkill = await admin.from("test_sections").select("id", { count: "exact", head: true }).eq("test_id", testId).eq("skill", skill);
    const n = (sameSkill.count ?? 0) + 1;
    const title = skill === "listening" ? `Part ${n}` : skill === "reading" ? `Reading Passage ${n}` : `Writing Task ${n}`;
    const duration = skill === "listening" ? 8 : skill === "reading" ? 20 : n === 1 ? 20 : 40;
    const { error } = await admin.from("test_sections").insert({ test_id: testId, skill, section_order: order, title, duration_minutes: duration });
    if (error) return { error: "Could not add the section." };
    await audit(viewer.user.id, "section.create", "test", testId, { skill });
    revalidatePath(`/admin/tests/${testId}`);
    return {};
  });
}

export async function deleteSection(sectionId: string): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(sectionId).success) return { error: "Invalid section." };
    const admin = createAdminClient();
    const { data: s } = await admin.from("test_sections").select("test_id").eq("id", sectionId).maybeSingle();
    if (!s) return { error: "Section not found." };
    if ((await attemptCount(s.test_id)) > 0) return { error: "Students have attempted this test; its structure is locked." };
    const { error } = await admin.from("test_sections").delete().eq("id", sectionId);
    if (error) return { error: "Could not delete the section." };
    await audit(viewer.user.id, "section.delete", "test", s.test_id, { sectionId });
    revalidatePath(`/admin/tests/${s.test_id}`);
    return {};
  });
}

/** Replaces a listening/reading section's content from the JSON editor (atomic, in the database). */
export async function saveSectionContent(sectionId: string, json: string): Promise<ActionResult<{ questions: number }> & { problems?: string[] }> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(sectionId).success || typeof json !== "string" || json.length > 200_000) return { error: "Invalid request." };
    const admin = createAdminClient();
    const { data: s } = await admin.from("test_sections").select("test_id, skill").eq("id", sectionId).maybeSingle();
    if (!s) return { error: "Section not found." };
    if (s.skill !== "listening" && s.skill !== "reading") return { error: "Only listening and reading sections have question content." };
    const parsed = parseSectionContent(json, s.skill);
    if (!parsed.ok) return { error: "The content has problems.", problems: parsed.problems } as ActionResult<{ questions: number }>;
    const { data, error } = await admin.rpc("admin_replace_section_content", { p_section: sectionId, p_content: parsed.content });
    if (error) {
      if (error.message.includes("test has attempts")) return { error: "Students have attempted this test; its questions are locked. Edit answer keys individually, or create a new test." };
      console.error("[admin] replace section failed", error.message);
      return { error: "Could not save. Check that question numbers are unique in this section." };
    }
    await audit(viewer.user.id, "section.replace_content", "test", s.test_id, { sectionId, questions: data });
    revalidatePath(`/admin/tests/${s.test_id}`);
    return { data: { questions: Number(data) } };
  }) as Promise<ActionResult<{ questions: number }> & { problems?: string[] }>;
}

/** Fixing an answer key is always allowed. Existing scores are not recalculated. */
export async function updateAnswerKey(questionId: string, input: { answers: string; explanation?: string }): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(questionId).success) return { error: "Invalid question." };
    const parsed = answerKeySchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
    const admin = createAdminClient();
    const { data: q } = await admin.from("questions").select("id, test_sections(test_id)").eq("id", questionId).maybeSingle();
    if (!q) return { error: "Question not found." };
    const { error } = await admin
      .from("question_answers")
      .upsert({ question_id: questionId, answers: parsed.data.answers, explanation: parsed.data.explanation || null, updated_at: new Date().toISOString() });
    if (error) return { error: "Could not save the answer key." };
    const sec = (Array.isArray(q.test_sections) ? q.test_sections[0] : q.test_sections) as { test_id: string } | null;
    await audit(viewer.user.id, "question.update_key", "question", questionId, { answers: parsed.data.answers });
    if (sec) revalidatePath(`/admin/tests/${sec.test_id}`);
    return {};
  });
}

export async function setSectionWritingPrompt(sectionId: string, promptId: string): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(sectionId).success || !uuid.safeParse(promptId).success) return { error: "Invalid request." };
    const admin = createAdminClient();
    const { data: s } = await admin.from("test_sections").select("test_id, skill").eq("id", sectionId).maybeSingle();
    if (!s || s.skill !== "writing") return { error: "Not a writing section." };
    if ((await attemptCount(s.test_id)) > 0) return { error: "Students have attempted this test; its structure is locked." };
    const { data: p } = await admin.from("writing_prompts").select("id, task_number").eq("id", promptId).maybeSingle();
    if (!p) return { error: "Prompt not found." };
    const { error } = await admin
      .from("test_sections")
      .update({ writing_prompt_id: promptId, title: `Writing Task ${p.task_number}`, duration_minutes: p.task_number === 1 ? 20 : 40 })
      .eq("id", sectionId);
    if (error) return { error: "Could not link the prompt." };
    await audit(viewer.user.id, "section.set_prompt", "test", s.test_id, { sectionId, promptId });
    revalidatePath(`/admin/tests/${s.test_id}`);
    return {};
  });
}

const AUDIO_MIME = ["audio/mpeg", "audio/mp4", "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm", "audio/aac"];
const audioSchema = z.object({
  path: z.string().regex(/^tests\/[0-9a-f-]{36}\/[0-9a-z._-]{1,120}$/i),
  title: z.string().trim().min(1).max(200),
  mimeType: z.enum(AUDIO_MIME as [string, ...string[]]),
  durationSeconds: z.number().int().min(1).max(3600).nullable(),
  transcript: z.string().max(30000).optional(),
});

/**
 * Called after the admin's browser uploads to the private `listening-audio`
 * bucket (storage policy: admins only). Verifies the object exists before linking.
 */
export async function registerSectionAudio(sectionId: string, input: z.input<typeof audioSchema>): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(sectionId).success) return { error: "Invalid section." };
    const parsed = audioSchema.safeParse(input);
    if (!parsed.success) return { error: "Invalid audio details." };
    const admin = createAdminClient();
    const { data: s } = await admin.from("test_sections").select("test_id, skill").eq("id", sectionId).maybeSingle();
    if (!s || s.skill !== "listening") return { error: "Audio can only be added to listening sections." };
    if (!parsed.data.path.startsWith(`tests/${s.test_id}/`)) return { error: "Invalid audio path." };
    const folder = parsed.data.path.slice(0, parsed.data.path.lastIndexOf("/"));
    const file = parsed.data.path.slice(folder.length + 1);
    const { data: listing } = await admin.storage.from("listening-audio").list(folder, { search: file, limit: 5 });
    const obj = listing?.find((o) => o.name === file);
    if (!obj) return { error: "The uploaded file was not found in storage." };
    const size = Number((obj.metadata as { size?: number } | null)?.size ?? 0);
    const { data: audio, error } = await admin
      .from("listening_audio")
      .insert({
        title: parsed.data.title,
        source: "storage",
        storage_path: parsed.data.path,
        mime_type: parsed.data.mimeType,
        size_bytes: size || null,
        duration_seconds: parsed.data.durationSeconds,
        transcript: parsed.data.transcript?.trim() || null,
        uploaded_by: viewer.user.id,
      })
      .select("id")
      .single();
    if (error || !audio) return { error: "Could not save the audio." };
    const { error: linkError } = await admin.from("test_sections").update({ audio_id: audio.id }).eq("id", sectionId);
    if (linkError) return { error: "Could not link the audio." };
    await audit(viewer.user.id, "section.set_audio", "test", s.test_id, { sectionId, path: parsed.data.path });
    revalidatePath(`/admin/tests/${s.test_id}`);
    return {};
  });
}

export async function updateAudioTranscript(audioId: string, transcript: string): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(audioId).success || typeof transcript !== "string" || transcript.length > 30000) return { error: "Invalid request." };
    const { error } = await createAdminClient().from("listening_audio").update({ transcript: transcript.trim() || null }).eq("id", audioId);
    if (error) return { error: "Could not save the transcript." };
    await audit(viewer.user.id, "audio.update_transcript", "audio", audioId);
    return {};
  });
}
