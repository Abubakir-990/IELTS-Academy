import { describe, expect, it } from "vitest";
import { answerKeySchema, grammarLessonSchema, speakingTopicSchema, testMetaSchema, vocabularySchema, writingPromptSchema } from "@/features/admin/schemas";
import { effectivePlan } from "@/config/plans";

const lesson = {
  slug: "present-simple",
  title: "Present simple",
  topic: "Tenses",
  level: "A2",
  summary: "Habits, facts and routines.",
  explanationEn: "Use the present simple for habits, facts and timetables. Add -s for he, she and it.",
  explanationUz: "",
  examplesJson: '[{"sentence":"She works here."}]',
  mistakesJson: "[]",
  exercisesJson: JSON.stringify([
    { id: "q1", type: "choice", prompt: "She ___ to work.", options: ["go", "goes"], answers: ["goes"], explanation: "Third person -s" },
    { id: "q2", type: "gap", prompt: "Water ___ (boil) at 100°C.", answers: ["boils"] },
  ]),
  sortOrder: 1,
  status: "published",
} as const;

describe("admin content schemas", () => {
  it("splits grammar answers into a separate key and strips them from public exercises", () => {
    const res = grammarLessonSchema.parse(lesson);
    expect(JSON.stringify(res.lesson.exercises)).not.toMatch(/answers|explanation|boils/);
    expect(res.lesson.exercises[0]).toEqual({ id: "q1", type: "choice", prompt: "She ___ to work.", options: ["go", "goes"] });
    expect(res.keys).toEqual({ q1: { answers: ["goes"], explanation: "Third person -s" }, q2: { answers: ["boils"], explanation: null } });
  });

  it("rejects choice answers that aren't options, duplicate ids and broken JSON", () => {
    const bad = (exercises: unknown) => grammarLessonSchema.safeParse({ ...lesson, exercisesJson: JSON.stringify(exercises) }).success;
    expect(bad([{ id: "q1", type: "choice", prompt: "Pick one", options: ["a", "b"], answers: ["c"] }])).toBe(false);
    expect(bad([{ id: "q1", type: "gap", prompt: "Fill it", answers: ["a"] }, { id: "q1", type: "gap", prompt: "Again", answers: ["b"] }])).toBe(false);
    expect(grammarLessonSchema.safeParse({ ...lesson, examplesJson: "[{" }).success).toBe(false);
  });

  it("matches writing task types to task number and requires a visual for Academic Task 1", () => {
    const base = { examTrack: "academic", taskNumber: 2, taskType: "opinion", title: "Remote work", prompt: "Some people think remote work is better. Discuss and give your opinion.", difficulty: "medium", status: "draft" } as const;
    expect(writingPromptSchema.safeParse(base).success).toBe(true);
    expect(writingPromptSchema.safeParse({ ...base, taskType: "bar_chart" }).success).toBe(false);
    expect(writingPromptSchema.safeParse({ ...base, taskNumber: 1, taskType: "bar_chart" }).success).toBe(false);
    const visual = JSON.stringify({ kind: "bar", title: "Sales", categories: ["2020", "2021"], series: [{ name: "A", values: [1, 2] }] });
    const ok = writingPromptSchema.parse({ ...base, taskNumber: 1, taskType: "bar_chart", visualJson: visual });
    expect(ok).toMatchObject({ task_number: 1, min_words: 150, time_minutes: 20, visual: { kind: "bar" } });
    expect(writingPromptSchema.safeParse({ ...base, examTrack: "general", taskNumber: 1, taskType: "formal_letter" }).success).toBe(true);
  });

  it("builds speaking cue cards and question lists", () => {
    const p2 = speakingTopicSchema.parse({ part: 2, topic: "A trip", questions: "", cueTask: "Describe a trip you enjoyed.", cuePoints: "where you went\nwho you went with\n", cueEnding: "and explain why you enjoyed it.", status: "published" });
    expect(p2).toMatchObject({ part: 2, questions: [], cue_card: { task: "Describe a trip you enjoyed.", points: ["where you went", "who you went with"] } });
    expect(speakingTopicSchema.safeParse({ part: 1, topic: "Home", questions: "Only one?", cuePoints: "", status: "draft" }).success).toBe(false);
  });

  it("normalises vocabulary, test metadata and answer keys", () => {
    expect(vocabularySchema.parse({ word: "mitigate", definition: "to make less severe", synonyms: "reduce, ease ,", topic: "environment", level: "C1", status: "published" })).toMatchObject({ synonyms: ["reduce", "ease"], part_of_speech: null });
    expect(testMetaSchema.safeParse({ slug: "Bad Slug", title: "T est", testType: "reading", examTrack: "both", difficulty: "medium", minPlan: "free" }).success).toBe(false);
    expect(answerKeySchema.parse({ answers: " colour | color " }).answers).toEqual(["colour", "color"]);
    expect(answerKeySchema.safeParse({ answers: " | " }).success).toBe(false);
  });
});

describe("effectivePlan", () => {
  const now = Date.parse("2026-12-05T12:00:00Z");
  it("grants the paid plan only while active and unexpired", () => {
    expect(effectivePlan({ plan: "pro", status: "active", current_period_end: null }, now)).toBe("pro");
    expect(effectivePlan({ plan: "premium", status: "active", current_period_end: "2026-12-31T23:59:59Z" }, now)).toBe("premium");
    expect(effectivePlan({ plan: "premium", status: "active", current_period_end: "2026-12-01T23:59:59Z" }, now)).toBe("free");
    expect(effectivePlan({ plan: "pro", status: "canceled", current_period_end: null }, now)).toBe("free");
    expect(effectivePlan({ plan: "enterprise", status: "active", current_period_end: null }, now)).toBe("free");
    expect(effectivePlan(null, now)).toBe("free");
  });
});
