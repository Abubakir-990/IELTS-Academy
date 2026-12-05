import { describe, it, expect, beforeAll } from "vitest";
import { createTestDb, createUser, asUser, type TestDb } from "./harness";

let db: TestDb;
let alice: string;
let bob: string;
let admin: string;
let testId: string;
let questionId: string;
let attemptId: string;

beforeAll(async () => {
  db = await createTestDb();
  alice = await createUser(db, "alice@example.com", {
    full_name: "Alice",
    target_band: "7.5",
    exam_track: "general",
    english_level: "B2",
    exam_date: "2027-03-01",
  });
  bob = await createUser(db, "bob@example.com", { full_name: "Bob", target_band: "11", role: "super_admin" });
  admin = await createUser(db, "admin@example.com", { full_name: "Admin" });
  await db.query("insert into public.user_roles (user_id, role) values ($1, 'admin')", [admin]);

  const t = await db.query<{ id: string }>(
    "insert into public.mock_tests (slug, title, test_type, status) values ('rls-test', 'RLS test', 'reading', 'published') returning id",
  );
  testId = t.rows[0]!.id;
  const s = await db.query<{ id: string }>(
    "insert into public.test_sections (test_id, skill, section_order, title) values ($1, 'reading', 1, 'Passage 1') returning id",
    [testId],
  );
  const g = await db.query<{ id: string }>(
    "insert into public.question_groups (section_id, group_order, question_type, instructions) values ($1, 1, 'short_answer', 'Answer') returning id",
    [s.rows[0]!.id],
  );
  const q = await db.query<{ id: string }>(
    "insert into public.questions (group_id, section_id, question_number, prompt) values ($1, $2, 1, 'Q1') returning id",
    [g.rows[0]!.id, s.rows[0]!.id],
  );
  questionId = q.rows[0]!.id;
  await db.query("insert into public.question_answers (question_id, answers) values ($1, array['secret'])", [questionId]);
  const a = await db.query<{ id: string }>(
    "insert into public.test_attempts (user_id, test_id) values ($1, $2) returning id",
    [alice, testId],
  );
  attemptId = a.rows[0]!.id;
});

describe("new-user bootstrap trigger", () => {
  it("creates profile, student role, preferences and free subscription with validated metadata", async () => {
    const p = await db.query<{ full_name: string; target_band: string; exam_track: string; english_level: string }>(
      "select full_name, target_band::text, exam_track::text, english_level::text from public.profiles where id = $1",
      [alice],
    );
    expect(p.rows[0]).toEqual({ full_name: "Alice", target_band: "7.5", exam_track: "general", english_level: "B2" });
    const roles = await db.query("select role from public.user_roles where user_id = $1", [alice]);
    expect(roles.rows).toEqual([{ role: "student" }]);
    const sub = await db.query("select plan from public.subscriptions where user_id = $1", [alice]);
    expect(sub.rows).toEqual([{ plan: "free" }]);
    const pref = await db.query("select theme from public.user_preferences where user_id = $1", [alice]);
    expect(pref.rows).toEqual([{ theme: "system" }]);
  });

  it("ignores invalid bands and never grants roles from metadata", async () => {
    const p = await db.query<{ target_band: string | null }>("select target_band from public.profiles where id = $1", [bob]);
    expect(p.rows[0]!.target_band).toBeNull();
    const roles = await db.query("select role from public.user_roles where user_id = $1", [bob]);
    expect(roles.rows).toEqual([{ role: "student" }]);
  });
});

describe("row level security", () => {
  it("students only see their own profile", async () => {
    const rows = await asUser(db, alice, (tx) => tx.query("select id from public.profiles"));
    expect(rows.rows).toEqual([{ id: alice }]);
  });

  it("admins can see all profiles", async () => {
    const rows = await asUser(db, admin, (tx) => tx.query("select id from public.profiles"));
    expect(rows.rows.length).toBe(3);
  });

  it("anon cannot read profiles", async () => {
    const rows = await asUser(db, null, (tx) => tx.query("select id from public.profiles").catch(() => ({ rows: [] })));
    expect(rows.rows).toEqual([]);
  });

  it("students can edit descriptive profile fields", async () => {
    const res = await asUser(db, alice, (tx) =>
      tx.query("update public.profiles set full_name = 'Alice B' where id = $1 returning full_name", [alice]),
    );
    expect(res.rows).toEqual([{ full_name: "Alice B" }]);
  });

  it("students cannot change XP, streak or suspension", async () => {
    await expect(
      asUser(db, alice, (tx) => tx.query("update public.profiles set xp = 99999 where id = $1", [alice])),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asUser(db, alice, (tx) => tx.query("update public.profiles set is_suspended = false where id = $1", [alice])),
    ).rejects.toThrow(/permission denied/);
  });

  it("students cannot grant themselves admin", async () => {
    await expect(
      asUser(db, alice, (tx) => tx.query("insert into public.user_roles (user_id, role) values ($1, 'super_admin')", [alice])),
    ).rejects.toThrow(/permission denied/);
  });

  it("students cannot update another student's profile", async () => {
    const res = await asUser(db, alice, (tx) =>
      tx.query("update public.profiles set full_name = 'hacked' where id = $1 returning id", [bob]),
    );
    expect(res.rows).toEqual([]);
  });

  it("answer keys are hidden from students but visible to admins", async () => {
    const student = await asUser(db, alice, (tx) => tx.query("select * from public.question_answers"));
    expect(student.rows).toEqual([]);
    const adm = await asUser(db, admin, (tx) => tx.query("select answers from public.question_answers"));
    expect(adm.rows).toEqual([{ answers: ["secret"] }]);
  });

  it("students can read published questions", async () => {
    const res = await asUser(db, alice, (tx) => tx.query("select id from public.questions"));
    expect(res.rows).toEqual([{ id: questionId }]);
  });

  it("draft tests are hidden from students", async () => {
    await db.query("update public.mock_tests set status = 'draft' where id = $1", [testId]);
    const res = await asUser(db, alice, (tx) => tx.query("select id from public.questions"));
    expect(res.rows).toEqual([]);
    await db.query("update public.mock_tests set status = 'published' where id = $1", [testId]);
  });

  it("students cannot write scores to attempts", async () => {
    await expect(
      asUser(db, alice, (tx) => tx.query("update public.test_attempts set overall_band = 9 where id = $1", [attemptId])),
    ).rejects.toThrow(/permission denied/);
  });

  it("students cannot see other students' attempts", async () => {
    const res = await asUser(db, bob, (tx) => tx.query("select id from public.test_attempts"));
    expect(res.rows).toEqual([]);
  });

  it("students cannot create content", async () => {
    await expect(
      asUser(db, alice, (tx) =>
        tx.query("insert into public.mock_tests (slug, title, test_type) values ('hack-test', 'Hack', 'reading')"),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("admins can create content through RLS", async () => {
    const res = await asUser(db, admin, (tx) =>
      tx.query("insert into public.mock_tests (slug, title, test_type) values ('admin-test', 'Admin', 'reading') returning slug"),
    );
    expect(res.rows).toEqual([{ slug: "admin-test" }]);
  });

  it("server-only functions are not executable by students", async () => {
    await expect(asUser(db, alice, (tx) => tx.query("select public.award_xp($1, 100)", [alice]))).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      asUser(db, alice, (tx) => tx.query("select public.check_rate_limit('x', 1, 60)")),
    ).rejects.toThrow(/permission denied/);
  });

  it("notifications: students may only toggle read_at", async () => {
    const n = await db.query<{ id: string }>(
      "insert into public.notifications (user_id, type, title) values ($1, 'system', 'Hi') returning id",
      [alice],
    );
    const ok = await asUser(db, alice, (tx) =>
      tx.query("update public.notifications set read_at = now() where id = $1 returning id", [n.rows[0]!.id]),
    );
    expect(ok.rows.length).toBe(1);
    await expect(
      asUser(db, alice, (tx) => tx.query("update public.notifications set title = 'x' where id = $1", [n.rows[0]!.id])),
    ).rejects.toThrow(/permission denied/);
  });

  it("notifications: students can delete only their own", async () => {
    const mine = await db.query<{ id: string }>("insert into public.notifications (user_id, type, title) values ($1, 'system', 'Mine') returning id", [alice]);
    const theirs = await db.query<{ id: string }>("insert into public.notifications (user_id, type, title) values ($1, 'system', 'Theirs') returning id", [bob]);
    const del = await asUser(db, alice, (tx) => tx.query("delete from public.notifications where id = any($1::uuid[]) returning id", [[mine.rows[0]!.id, theirs.rows[0]!.id]]));
    expect(del.rows.map((r) => (r as { id: string }).id)).toEqual([mine.rows[0]!.id]);
    const left = await db.query("select id from public.notifications where id = $1", [theirs.rows[0]!.id]);
    expect(left.rows.length).toBe(1);
  });

  it("preferences: students update their own row only", async () => {
    const own = await asUser(db, alice, (tx) => tx.query("update public.user_preferences set tutor_language = 'uz', timezone = 'Asia/Tashkent' where user_id = $1 returning user_id", [alice]));
    expect(own.rows.length).toBe(1);
    const other = await asUser(db, alice, (tx) => tx.query("update public.user_preferences set tutor_language = 'ru' where user_id = $1 returning user_id", [bob]));
    expect(other.rows.length).toBe(0);
    const bobPref = await db.query<{ tutor_language: string }>("select tutor_language from public.user_preferences where user_id = $1", [bob]);
    expect(bobPref.rows[0]!.tutor_language).toBe("en");
    await expect(asUser(db, alice, (tx) => tx.query("update public.user_preferences set tutor_language = 'de' where user_id = $1", [alice]))).rejects.toThrow();
  });

  it("admin_platform_stats is forbidden for students", async () => {
    await expect(asUser(db, alice, (tx) => tx.query("select public.admin_platform_stats()"))).rejects.toThrow(/forbidden/);
    const res = await asUser(db, admin, (tx) =>
      tx.query<{ s: { total_users: number } }>("select public.admin_platform_stats() as s"),
    );
    expect(res.rows[0]!.s.total_users).toBe(3);
  });
});

describe("server functions", () => {
  it("award_xp updates level along the curve", async () => {
    await db.query("select public.award_xp($1, 450)", [bob]);
    const r = await db.query<{ xp: number; level: number }>("select xp, level from public.profiles where id = $1", [bob]);
    expect(r.rows[0]).toEqual({ xp: 450, level: 3 });
  });

  it("touch_streak increments on consecutive days and resets after a gap", async () => {
    const q = (d: string) => db.query<{ s: number }>("select public.touch_streak($1, $2::date) as s", [admin, d]);
    expect((await q("2026-01-01")).rows[0]!.s).toBe(1);
    expect((await q("2026-01-02")).rows[0]!.s).toBe(2);
    expect((await q("2026-01-02")).rows[0]!.s).toBe(2);
    expect((await q("2026-01-05")).rows[0]!.s).toBe(1);
    const r = await db.query<{ longest_streak: number }>("select longest_streak from public.profiles where id = $1", [admin]);
    expect(r.rows[0]!.longest_streak).toBe(2);
  });

  it("check_rate_limit enforces the window", async () => {
    const hit = async () => (await db.query<{ ok: boolean }>("select public.check_rate_limit('k', 2, 60) as ok")).rows[0]!.ok;
    expect(await hit()).toBe(true);
    expect(await hit()).toBe(true);
    expect(await hit()).toBe(false);
  });

  it("band constraint rejects invalid values", async () => {
    await expect(
      db.query("update public.test_attempts set overall_band = 6.3 where id = $1", [attemptId]),
    ).rejects.toThrow(/check constraint/);
  });
});
