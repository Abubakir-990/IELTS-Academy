import { describe, it, expect, beforeAll } from "vitest";
import { createTestDb, createUser, asUser, type TestDb } from "./harness";

let db: TestDb;
let student: string;
let admin: string;
let testId: string;
let sectionId: string;

const content = {
  title: "Passage 1",
  instructions: "Spend 20 minutes.",
  duration_minutes: 20,
  passages: [{ title: "Bees", subtitle: "A short text", body: "Bees are insects that pollinate many crops and live in large colonies." }],
  groups: [
    {
      type: "multiple_choice",
      instructions: "Choose A, B or C.",
      passage: 0,
      questions: [{ n: 1, prompt: "Bees are", options: [["A", "birds"], ["B", "insects"], ["C", "fish"]], answer: ["B"], explanation: "First sentence." }],
    },
    {
      type: "matching_features",
      instructions: "Match.",
      passage: 0,
      options: [["A", "colonies"], ["B", "crops"]],
      questions: [
        { n: 2, prompt: "Pollinated by bees", answer: ["B"] },
        { n: 3, prompt: "Where bees live", answer: ["A"] },
      ],
    },
  ],
};

beforeAll(async () => {
  db = await createTestDb();
  student = await createUser(db, "s@example.com", { full_name: "Student" });
  admin = await createUser(db, "a@example.com", { full_name: "Admin" });
  await db.query("insert into public.user_roles (user_id, role) values ($1, 'admin')", [admin]);
  const t = await db.query<{ id: string }>("insert into public.mock_tests (slug, title, test_type, status) values ('admin-edit', 'Admin edit', 'reading', 'draft') returning id");
  testId = t.rows[0]!.id;
  const s = await db.query<{ id: string }>("insert into public.test_sections (test_id, skill, section_order, title) values ($1, 'reading', 1, 'Old') returning id", [testId]);
  sectionId = s.rows[0]!.id;
});

describe("admin_replace_section_content", () => {
  it("is forbidden for students", async () => {
    await expect(asUser(db, student, (tx) => tx.query("select public.admin_replace_section_content($1, $2)", [sectionId, content]))).rejects.toThrow(/forbidden/);
  });

  it("writes passages, groups, options, questions and keys atomically", async () => {
    await asUser(db, admin, async (tx) => {
      const res = await tx.query<{ n: number }>("select public.admin_replace_section_content($1, $2) as n", [sectionId, content]);
      expect(res.rows[0]!.n).toBe(3);
      const sec = await tx.query<{ title: string; duration_minutes: number }>("select title, duration_minutes from public.test_sections where id = $1", [sectionId]);
      expect(sec.rows[0]).toEqual({ title: "Passage 1", duration_minutes: 20 });
      const groups = await tx.query("select question_type, passage_id is not null as has_passage from public.question_groups where section_id = $1 order by group_order", [sectionId]);
      expect(groups.rows).toEqual([{ question_type: "multiple_choice", has_passage: true }, { question_type: "matching_features", has_passage: true }]);
      // Admin can read the keys; they were written with the questions.
      const keys = await tx.query<{ question_number: number; answers: string[] }>(
        "select q.question_number, a.answers from public.questions q join public.question_answers a on a.question_id = q.id where q.section_id = $1 order by 1",
        [sectionId],
      );
      expect(keys.rows.map((r) => [r.question_number, r.answers])).toEqual([[1, ["B"]], [2, ["B"]], [3, ["A"]]]);
      const opts = await tx.query<{ c: number }>(
        "select count(*)::int as c from public.question_options o left join public.questions q on q.id = o.question_id left join public.question_groups g on g.id = o.group_id where coalesce(q.section_id, g.section_id) = $1",
        [sectionId],
      );
      expect(opts.rows[0]!.c).toBe(5);
    });
  });

  it("replaces instead of appending on a second save", async () => {
    const smaller = { ...content, groups: [content.groups[0]] };
    await asUser(db, admin, async (tx) => {
      await tx.query("select public.admin_replace_section_content($1, $2)", [sectionId, content]);
      await tx.query("select public.admin_replace_section_content($1, $2)", [sectionId, smaller]);
      const n = await tx.query<{ c: number }>("select count(*)::int as c from public.questions where section_id = $1", [sectionId]);
      expect(n.rows[0]!.c).toBe(1);
      const p = await tx.query<{ c: number }>("select count(*)::int as c from public.reading_passages where section_id = $1", [sectionId]);
      expect(p.rows[0]!.c).toBe(1);
    });
  });

  it("refuses once the test has attempts, protecting student history", async () => {
    await db.query("insert into public.test_attempts (user_id, test_id) values ($1, $2)", [student, testId]);
    await expect(asUser(db, admin, (tx) => tx.query("select public.admin_replace_section_content($1, $2)", [sectionId, content]))).rejects.toThrow(/test has attempts/);
  });
});

describe("admin audit log", () => {
  it("is readable by admins only and not writable by users", async () => {
    await db.query("insert into public.admin_audit_log (actor_id, action, target_type) values ($1, 'test.update', 'test')", [admin]);
    const a = await asUser(db, admin, (tx) => tx.query("select id from public.admin_audit_log"));
    expect(a.rows.length).toBe(1);
    const s = await asUser(db, student, (tx) => tx.query("select id from public.admin_audit_log"));
    expect(s.rows.length).toBe(0);
    await expect(asUser(db, admin, (tx) => tx.query("insert into public.admin_audit_log (actor_id, action, target_type) values ($1, 'fake.entry', 'x')", [admin]))).rejects.toThrow(/permission denied/);
  });
});
