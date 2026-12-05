import { describe, it, expect, beforeAll } from "vitest";
import { createTestDb, createUser, asUser, type TestDb } from "./harness";

let db: TestDb;
let alice: string;
let bob: string;
let mod: string;
let publishedId: string;
let hiddenId: string;

beforeAll(async () => {
  db = await createTestDb();
  alice = await createUser(db, "alice@example.com", { full_name: "Alice Smith" });
  bob = await createUser(db, "bob@example.com", { full_name: "Bob Jones" });
  mod = await createUser(db, "mod@example.com", { full_name: "Mod" });
  await db.query("insert into public.user_roles (user_id, role) values ($1, 'admin')", [mod]);
  // Writes happen as the server (no JWT), like the app's secret-key client.
  const p = await db.query<{ id: string }>(
    "insert into public.community_posts (user_id, category, title, body, result_band, result_track) values ($1, 'exam_story', 'Got 7.5 in Speaking', 'Here is what helped me prepare for the speaking test.', 7.5, 'academic') returning id",
    [alice],
  );
  publishedId = p.rows[0]!.id;
  const h = await db.query<{ id: string }>(
    "insert into public.community_posts (user_id, category, title, body, status) values ($1, 'tips', 'Hidden one', 'This post was hidden by a moderator for review.', 'hidden') returning id",
    [alice],
  );
  hiddenId = h.rows[0]!.id;
  await db.query("insert into public.community_comments (post_id, user_id, body) values ($1, $2, 'Thanks, very useful!')", [publishedId, bob]);
  await db.query("insert into public.community_reactions (post_id, user_id) values ($1, $2)", [publishedId, bob]);
  await db.query("insert into public.community_reports (reporter_id, post_id, reason) values ($1, $2, 'spam spam')", [bob, hiddenId]);
});

describe("community RLS", () => {
  it("lets signed-in learners read published posts, comments and reactions", async () => {
    await asUser(db, bob, async (tx) => {
      const posts = await tx.query<{ id: string }>("select id from public.community_posts");
      expect(posts.rows.map((r) => r.id)).toEqual([publishedId]);
      expect((await tx.query("select id from public.community_comments")).rows).toHaveLength(1);
      expect((await tx.query("select post_id from public.community_reactions")).rows).toHaveLength(1);
    });
  });

  it("shows authors their own hidden posts, and admins everything", async () => {
    await asUser(db, alice, async (tx) => {
      expect((await tx.query("select id from public.community_posts")).rows).toHaveLength(2);
    });
    await asUser(db, mod, async (tx) => {
      expect((await tx.query("select id from public.community_posts")).rows).toHaveLength(2);
      expect((await tx.query("select id from public.community_reports")).rows).toHaveLength(1);
    });
  });

  it("hides reports from non-admins", async () => {
    await asUser(db, bob, async (tx) => {
      expect((await tx.query("select id from public.community_reports")).rows).toHaveLength(0);
    });
  });

  it("is invisible to anonymous visitors", async () => {
    // Either no privilege at all or no visible rows — both mean nothing leaks.
    await asUser(db, null, async (tx) => {
      const rows = await tx
        .query("select id from public.community_posts")
        .then((r) => r.rows)
        .catch((e: Error) => {
          expect(e.message).toMatch(/permission denied/);
          return [];
        });
      expect(rows).toHaveLength(0);
    });
  });

  it.each([
    ["insert a post", "insert into public.community_posts (user_id, category, title, body) values ($1, 'tips', 'Direct insert', 'Trying to bypass the server checks here.')"],
    ["like as someone else", "insert into public.community_reactions (post_id, user_id) select id, $1 from public.community_posts limit 1"],
    ["pin a post", "update public.community_posts set is_pinned = true where user_id = $1"],
    ["delete posts", "delete from public.community_posts where user_id = $1"],
  ])("blocks learners who try to %s directly", async (_label, sql) => {
    await asUser(db, alice, async (tx) => {
      await expect(tx.query(sql, [alice])).rejects.toThrow(/permission denied/);
    });
  });

  it("rejects invalid categories, bands and double reports", async () => {
    await expect(db.query("insert into public.community_posts (user_id, category, title, body) values ($1, 'memes', 'Bad category', 'This category does not exist at all.')", [alice])).rejects.toThrow();
    await expect(db.query("insert into public.community_posts (user_id, category, title, body, result_band) values ($1, 'tips', 'Bad band here', 'A band of 7.3 is not a valid half band.', 7.3)", [alice])).rejects.toThrow();
    await expect(db.query("insert into public.community_reports (reporter_id, post_id, reason) values ($1, $2, 'again')", [bob, hiddenId])).rejects.toThrow(/duplicate/);
    await expect(db.query("insert into public.community_reports (reporter_id, reason) values ($1, 'no target')", [bob])).rejects.toThrow();
  });
});

describe("Atlas voice schema", () => {
  it("defaults conversations to chat mode and accepts voice personas", async () => {
    const c = await db.query<{ mode: string }>("insert into public.tutor_conversations (user_id) values ($1) returning mode", [alice]);
    expect(c.rows[0]!.mode).toBe("chat");
    await db.query("insert into public.tutor_conversations (user_id, mode, persona, language) values ($1, 'voice', 'street', 'uz')", [alice]);
    await expect(db.query("insert into public.tutor_conversations (user_id, mode, persona) values ($1, 'voice', 'Bad Persona!')", [alice])).rejects.toThrow();
  });

  it("accepts the new AI features, prompt key and notification type", async () => {
    await db.query("insert into public.ai_usage_logs (feature, provider, model, status) values ('atlas_voice', 'gemini', 'm', 'success'), ('atlas_tts', 'elevenlabs', 'eleven_v4_turbo', 'success')");
    await db.query("insert into public.ai_prompts (key, system_prompt) values ('atlas_voice', 'A custom voice prompt for testing purposes.')");
    await db.query("insert into public.notifications (user_id, type, title) values ($1, 'community', 'Someone replied')", [alice]);
  });
});
