import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it, expect, beforeAll } from "vitest";
import { createTestDb, createUser, asUser, type TestDb } from "./harness";

let db: TestDb;
let student: string;

beforeAll(async () => {
  db = await createTestDb({ seed: true });
  student = await createUser(db, "seed-student@example.com");
}, 120_000);

const count = async (sql: string, params: unknown[] = []) => Number(((await db.query<{ n: number }>(sql, params)).rows[0]!).n);

describe("seed content", () => {
  it("loads tests, prompts, vocabulary, grammar, speaking topics and achievements", async () => {
    expect(await count("select count(*)::int n from public.mock_tests where status = 'published'")).toBe(5);
    expect(await count("select count(*)::int n from public.writing_prompts")).toBeGreaterThanOrEqual(20);
    expect(await count("select count(*)::int n from public.vocabulary")).toBe(100);
    expect(await count("select count(*)::int n from public.grammar_lessons")).toBe(11);
    expect(await count("select count(*)::int n from public.grammar_answer_keys")).toBe(11);
    expect(await count("select count(*)::int n from public.speaking_topics")).toBe(26);
    expect(await count("select count(*)::int n from public.achievements")).toBe(13);
  });

  it("gives every listening/reading skill exactly 40 questions, each with an answer key", async () => {
    const rows = (
      await db.query<{ slug: string; skill: string; n: number; keys: number }>(
        `select t.slug, s.skill::text, count(q.id)::int n, count(a.question_id)::int keys
         from public.mock_tests t
         join public.test_sections s on s.test_id = t.id
         join public.questions q on q.section_id = s.id
         left join public.question_answers a on a.question_id = q.id
         group by t.slug, s.skill`,
      )
    ).rows;
    expect(rows.length).toBe(7); // 3 practice tests + 2 mocks × (listening, reading)
    for (const r of rows) {
      expect(r.n, `${r.slug} ${r.skill}`).toBe(40);
      expect(r.keys, `${r.slug} ${r.skill}`).toBe(40);
    }
  });

  it("links full mocks to two writing prompts and every listening section to audio", async () => {
    expect(await count("select count(*)::int n from public.test_sections where skill = 'writing' and writing_prompt_id is not null")).toBe(4);
    expect(await count("select count(*)::int n from public.test_sections where skill = 'listening' and audio_id is null")).toBe(0);
  });

  it("lets students read published content but never answer keys", async () => {
    const tests = await asUser(db, student, (tx) => tx.query("select id from public.mock_tests"));
    expect(tests.rows.length).toBe(5);
    const questions = await asUser(db, student, (tx) => tx.query("select id from public.questions"));
    expect(questions.rows.length).toBe(280);
    const keys = await asUser(db, student, (tx) => tx.query("select * from public.question_answers"));
    expect(keys.rows.length).toBe(0);
    const grammarKeys = await asUser(db, student, (tx) => tx.query("select * from public.grammar_answer_keys"));
    expect(grammarKeys.rows.length).toBe(0);
  });

  it("stores grammar exercises without answers", async () => {
    const rows = (await db.query<{ exercises: Record<string, unknown>[] }>("select exercises from public.grammar_lessons")).rows;
    for (const r of rows) for (const e of r.exercises) {
      expect(e).not.toHaveProperty("answers");
      expect(e).not.toHaveProperty("explanation");
    }
  });

  it("is idempotent", async () => {
    await db.exec(readFileSync(path.join(process.cwd(), "supabase/seed.sql"), "utf8"));
    expect(await count("select count(*)::int n from public.questions")).toBe(280);
    expect(await count("select count(*)::int n from public.vocabulary")).toBe(100);
  });
});
