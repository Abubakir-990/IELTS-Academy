import { describe, it, expect, beforeAll } from "vitest";
import { createTestDb, createUser, asUser, type TestDb } from "./harness";

let db: TestDb;
let alice: string;
let bob: string;

beforeAll(async () => {
  db = await createTestDb();
  alice = await createUser(db, "a@example.com", { full_name: "A" });
  bob = await createUser(db, "b@example.com", { full_name: "B" });
  await db.query(
    `insert into public.progress_records (user_id, skill, source_type, minutes_spent, band) values
     ($1, 'reading', 'test_attempt', 30, 6.5), ($1, 'writing', 'writing', 40, 6), ($2, 'reading', 'test_attempt', 999 - 900, 7)`,
    [alice, bob],
  );
  const t = await db.query<{ id: string }>("insert into public.mock_tests (slug, title, test_type, status) values ('an-test', 'Analytics test', 'reading', 'published') returning id");
  const s = await db.query<{ id: string }>("insert into public.test_sections (test_id, skill, section_order, title) values ($1, 'reading', 1, 'S') returning id", [t.rows[0]!.id]);
  const g = await db.query<{ id: string }>("insert into public.question_groups (section_id, group_order, question_type, instructions) values ($1, 1, 'true_false_not_given', 'x') returning id", [s.rows[0]!.id]);
  const a = await db.query<{ id: string }>("insert into public.test_attempts (user_id, test_id, status) values ($1, $2, 'submitted') returning id", [alice, t.rows[0]!.id]);
  for (let n = 1; n <= 4; n++) {
    const q = await db.query<{ id: string }>("insert into public.questions (group_id, section_id, question_number) values ($1, $2, $3) returning id", [g.rows[0]!.id, s.rows[0]!.id, n]);
    await db.query("insert into public.user_answers (attempt_id, question_id, user_id, answer, is_correct) values ($1, $2, $3, 'TRUE', $4)", [a.rows[0]!.id, q.rows[0]!.id, alice, n <= 3]);
  }
});

describe("analytics functions", () => {
  it("my_learning_summary returns only the caller's totals and a daily series", async () => {
    const res = await asUser(db, alice, (tx) => tx.query<{ s: { total_minutes: number; completed_tests: number; activity: { minutes: number }[] } }>("select public.my_learning_summary(7) as s"));
    const s = res.rows[0]!.s;
    expect(s.total_minutes).toBe(70);
    expect(s.completed_tests).toBe(1);
    expect(s.activity).toHaveLength(7);
    expect(s.activity.reduce((acc, d) => acc + d.minutes, 0)).toBe(70);
  });

  it("my_question_type_accuracy aggregates per type", async () => {
    const res = await asUser(db, alice, (tx) => tx.query("select question_type, total::int, correct::int from public.my_question_type_accuracy()"));
    expect(res.rows).toEqual([{ question_type: "true_false_not_given", total: 4, correct: 3 }]);
    const other = await asUser(db, bob, (tx) => tx.query("select * from public.my_question_type_accuracy()"));
    expect(other.rows).toEqual([]);
  });

  it("my_monthly_activity returns one row per month", async () => {
    const res = await asUser(db, alice, (tx) => tx.query<{ minutes: string }>("select * from public.my_monthly_activity(3)"));
    expect(res.rows).toHaveLength(3);
    expect(Number(res.rows[2]!.minutes)).toBe(70);
  });

  it("anon cannot call analytics", async () => {
    await expect(asUser(db, null, (tx) => tx.query("select public.my_learning_summary(7)"))).rejects.toThrow(/permission denied/);
  });
});
