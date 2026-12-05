/** Validation for admin-managed content. Shared by server actions and tests. */
import { z } from "zod";

export const contentStatus = z.enum(["draft", "published", "archived"]);
const slug = z.string().trim().regex(/^[a-z0-9-]{3,80}$/, "Use 3–80 lowercase letters, digits or hyphens");
const cefr = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]);

export const testMetaSchema = z.object({
  slug,
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(2000).optional().default(""),
  testType: z.enum(["full", "listening", "reading", "writing"]),
  examTrack: z.enum(["academic", "general", "both"]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  minPlan: z.enum(["free", "pro", "premium"]),
});
export type TestMetaInput = z.input<typeof testMetaSchema>;

const finite = z.number().finite();
const visualSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(["line", "bar"]),
    title: z.string().min(1).max(200),
    xLabel: z.string().max(80).optional(),
    yLabel: z.string().max(80).optional(),
    unit: z.string().max(20).optional(),
    categories: z.array(z.string().max(60)).min(2).max(20),
    series: z.array(z.object({ name: z.string().min(1).max(60), values: z.array(finite).max(20) })).min(1).max(8),
  }),
  z.object({
    kind: z.literal("pie"),
    title: z.string().min(1).max(200),
    unit: z.string().max(20).optional(),
    charts: z.array(z.object({ label: z.string().max(60), slices: z.array(z.object({ name: z.string().min(1).max(60), value: finite.min(0) })).min(2).max(12) })).min(1).max(4),
  }),
  z.object({ kind: z.literal("table"), title: z.string().min(1).max(200), headers: z.array(z.string().max(60)).min(2).max(8), rows: z.array(z.array(z.string().max(80)).max(8)).min(1).max(20) }),
  z.object({ kind: z.literal("process"), title: z.string().min(1).max(200), steps: z.array(z.string().min(1).max(200)).min(3).max(15) }),
  z.object({
    kind: z.literal("map"),
    title: z.string().min(1).max(200),
    panels: z
      .array(
        z.object({
          label: z.string().max(60),
          features: z
            .array(z.object({ name: z.string().max(60), x: finite, y: finite, w: finite.min(0), h: finite.min(0), type: z.enum(["building", "green", "water", "road", "parking"]) }))
            .max(40),
        }),
      )
      .min(1)
      .max(2),
  }),
]);

export const TASK1_ACADEMIC = ["line_graph", "bar_chart", "pie_chart", "table", "map", "process", "mixed_chart"] as const;
export const TASK1_GENERAL = ["formal_letter", "semi_formal_letter", "informal_letter"] as const;
export const TASK2_TYPES = ["opinion", "discussion", "advantages_disadvantages", "problem_solution", "two_part"] as const;

export const writingPromptSchema = z
  .object({
    examTrack: z.enum(["academic", "general"]),
    taskNumber: z.coerce.number().pipe(z.union([z.literal(1), z.literal(2)])),
    taskType: z.enum([...TASK1_ACADEMIC, ...TASK1_GENERAL, ...TASK2_TYPES]),
    title: z.string().trim().min(3).max(200),
    prompt: z.string().trim().min(20).max(4000),
    visualJson: z.string().max(20000).optional().default(""),
    sampleAnswer: z.string().max(8000).optional().default(""),
    difficulty: z.enum(["easy", "medium", "hard"]),
    status: contentStatus,
  })
  .superRefine((v, ctx) => {
    const t1 = v.examTrack === "academic" ? (TASK1_ACADEMIC as readonly string[]) : (TASK1_GENERAL as readonly string[]);
    const allowed = v.taskNumber === 1 ? t1 : (TASK2_TYPES as readonly string[]);
    if (!allowed.includes(v.taskType)) ctx.addIssue({ code: "custom", path: ["taskType"], message: "This task type doesn't match the task number and exam type." });
    if (v.visualJson.trim()) {
      let raw: unknown;
      try {
        raw = JSON.parse(v.visualJson);
      } catch {
        ctx.addIssue({ code: "custom", path: ["visualJson"], message: "Visual must be valid JSON." });
        return;
      }
      const res = visualSchema.safeParse(raw);
      if (!res.success) ctx.addIssue({ code: "custom", path: ["visualJson"], message: `Visual: ${res.error.issues[0]?.path.join(".")} ${res.error.issues[0]?.message}` });
    } else if (v.taskNumber === 1 && v.examTrack === "academic") {
      ctx.addIssue({ code: "custom", path: ["visualJson"], message: "Academic Task 1 needs a visual (chart, table, process or map)." });
    }
  })
  .transform((v) => ({
    exam_track: v.examTrack,
    task_number: v.taskNumber,
    task_type: v.taskType,
    title: v.title,
    prompt: v.prompt,
    visual: v.visualJson.trim() ? (JSON.parse(v.visualJson) as unknown) : null,
    sample_answer: v.sampleAnswer.trim() || null,
    min_words: v.taskNumber === 1 ? 150 : 250,
    time_minutes: v.taskNumber === 1 ? 20 : 40,
    difficulty: v.difficulty,
    status: v.status,
  }));
export type WritingPromptInput = z.input<typeof writingPromptSchema>;

const lines = (max: number) =>
  z
    .string()
    .max(6000)
    .transform((s) => s.split("\n").map((l) => l.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(300)).max(max));

export const speakingTopicSchema = z
  .object({
    part: z.coerce.number().pipe(z.union([z.literal(1), z.literal(2), z.literal(3)])),
    topic: z.string().trim().min(2).max(120),
    questions: lines(15),
    cueTask: z.string().trim().max(300).optional().default(""),
    cuePoints: lines(6),
    cueEnding: z.string().trim().max(300).optional().default(""),
    status: contentStatus,
  })
  .superRefine((v, ctx) => {
    if (v.part === 2) {
      if (!v.cueTask) ctx.addIssue({ code: "custom", path: ["cueTask"], message: "Part 2 needs a cue-card task." });
      if (v.cuePoints.length < 2) ctx.addIssue({ code: "custom", path: ["cuePoints"], message: "Add at least two bullet points." });
    } else if (v.questions.length < 2) {
      ctx.addIssue({ code: "custom", path: ["questions"], message: "Add at least two questions (one per line)." });
    }
  })
  .transform((v) => ({
    part: v.part,
    topic: v.topic,
    questions: v.part === 2 ? [] : v.questions,
    cue_card: v.part === 2 ? { task: v.cueTask, points: v.cuePoints, ending: v.cueEnding || null } : null,
    status: v.status,
  }));
export type SpeakingTopicInput = z.input<typeof speakingTopicSchema>;

export const VOCAB_TOPICS = ["education", "environment", "technology", "business", "health", "science", "society", "culture", "travel", "academic"] as const;

export const vocabularySchema = z
  .object({
    word: z.string().trim().min(1).max(80),
    partOfSpeech: z.string().trim().max(30).optional().default(""),
    definition: z.string().trim().min(3).max(500),
    example: z.string().trim().max(500).optional().default(""),
    synonyms: z.string().max(500).optional().default(""),
    topic: z.enum(VOCAB_TOPICS),
    level: cefr,
    isAcademic: z.boolean().optional().default(false),
    ipa: z.string().trim().max(80).optional().default(""),
    translationUz: z.string().trim().max(200).optional().default(""),
    translationRu: z.string().trim().max(200).optional().default(""),
    status: contentStatus,
  })
  .transform((v) => ({
    word: v.word,
    part_of_speech: v.partOfSpeech || null,
    definition: v.definition,
    example: v.example || null,
    synonyms: v.synonyms.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12),
    topic: v.topic,
    level: v.level,
    is_academic: v.isAcademic,
    ipa: v.ipa || null,
    translation_uz: v.translationUz || null,
    translation_ru: v.translationRu || null,
    status: v.status,
  }));
export type VocabularyInput = z.input<typeof vocabularySchema>;

const exerciseSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_-]{1,20}$/i),
    type: z.enum(["choice", "gap"]),
    prompt: z.string().min(3).max(500),
    options: z.array(z.string().min(1).max(120)).min(2).max(6).optional(),
    answers: z.array(z.string().min(1).max(120)).min(1).max(6),
    explanation: z.string().max(600).optional(),
  })
  .superRefine((e, ctx) => {
    if (e.type === "choice" && !e.options) ctx.addIssue({ code: "custom", message: `${e.id}: choice exercises need options` });
    if (e.type === "choice" && e.options && !e.answers.every((a) => e.options!.includes(a))) ctx.addIssue({ code: "custom", message: `${e.id}: answers must be among the options` });
  });

function jsonField<T extends z.ZodType>(schema: T, label: string) {
  return z.string().transform((s, ctx) => {
    let raw: unknown;
    try {
      raw = JSON.parse(s || "[]");
    } catch {
      ctx.addIssue({ code: "custom", message: `${label} must be valid JSON.` });
      return z.NEVER;
    }
    const res = schema.safeParse(raw);
    if (!res.success) {
      const i = res.error.issues[0];
      ctx.addIssue({ code: "custom", message: `${label}: ${i?.path.join(".")} ${i?.message}`.trim() });
      return z.NEVER;
    }
    return res.data as z.infer<T>;
  });
}

export const grammarLessonSchema = z
  .object({
    slug,
    title: z.string().trim().min(3).max(200),
    topic: z.string().trim().min(2).max(80),
    level: cefr,
    summary: z.string().trim().min(10).max(500),
    explanationEn: z.string().trim().min(30).max(10000),
    explanationUz: z.string().trim().max(10000).optional().default(""),
    examplesJson: jsonField(z.array(z.object({ sentence: z.string().min(1).max(300), note: z.string().max(300).optional() })).max(20), "Examples"),
    mistakesJson: jsonField(z.array(z.object({ wrong: z.string().min(1).max(300), right: z.string().min(1).max(300), why: z.string().min(1).max(400) })).max(20), "Common mistakes"),
    exercisesJson: jsonField(z.array(exerciseSchema).min(1).max(30), "Exercises"),
    sortOrder: z.coerce.number().int().min(0).max(1000),
    status: contentStatus,
  })
  .superRefine((v, ctx) => {
    const ids = v.exercisesJson.map((e) => e.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", path: ["exercisesJson"], message: "Exercise ids must be unique." });
  })
  .transform((v) => ({
    lesson: {
      slug: v.slug,
      title: v.title,
      topic: v.topic,
      level: v.level,
      summary: v.summary,
      explanation_en: v.explanationEn,
      explanation_uz: v.explanationUz || null,
      examples: v.examplesJson,
      common_mistakes: v.mistakesJson,
      // Public exercise list never contains answers.
      exercises: v.exercisesJson.map(({ id, type, prompt, options }) => ({ id, type, prompt, ...(options ? { options } : {}) })),
      sort_order: v.sortOrder,
      status: v.status,
    },
    keys: Object.fromEntries(v.exercisesJson.map((e) => [e.id, { answers: e.answers, explanation: e.explanation ?? null }])),
  }));
export type GrammarLessonInput = z.input<typeof grammarLessonSchema>;

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(1).max(4000),
  notify: z.boolean().optional().default(true),
});

export const aiSettingsSchema = z.object({
  enabled: z.boolean(),
  model: z.string().trim().regex(/^[a-z0-9.\-]{3,60}$/i, "Use a model id like gemini-3.8-flash"),
  temperature: z.coerce.number().min(0).max(1.5),
  maxOutputTokens: z.coerce.number().int().min(256).max(32768),
});

export const PROMPT_KEYS = ["writing_evaluator", "speaking_examiner", "speaking_evaluator", "study_plan_generator", "vocabulary_assistant", "grammar_tutor", "personal_tutor", "atlas_voice"] as const;
export const promptOverrideSchema = z.object({
  key: z.enum(PROMPT_KEYS),
  systemPrompt: z.string().trim().min(20).max(12000),
});

export const answerKeySchema = z.object({
  answers: z
    .string()
    .transform((s) => s.split("|").map((a) => a.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(120)).min(1, "Enter at least one answer").max(10)),
  explanation: z.string().trim().max(1000).optional().default(""),
});
