import { describe, expect, it } from "vitest";
import { avatarTone, categoryById, communityDisplayName, COMMUNITY_CATEGORIES } from "@/config/community";
import { commentSchema, postSchema, reportSchema, sanitizeSearch } from "@/lib/validations/community";

const valid = { category: "exam_story", title: "Got 7.5 in Tashkent", body: "Here is exactly how I prepared for the speaking part." };

function monthsFromNow(delta: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + delta);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

describe("postSchema", () => {
  it("accepts a minimal post and trims text", () => {
    const r = postSchema.parse({ ...valid, title: `  ${valid.title}  `, resultBand: "", resultTrack: "", resultMonth: "", skill: "" });
    expect(r.title).toBe(valid.title);
    expect(r.resultBand).toBeUndefined();
    expect(r.skill).toBeUndefined();
  });

  it("accepts a shared result", () => {
    const r = postSchema.parse({ ...valid, resultBand: "7.5", resultTrack: "academic", resultMonth: monthsFromNow(-1), skill: "speaking" });
    expect(r.resultBand).toBe(7.5);
  });

  it.each([
    ["short title", { title: "Hi" }, "title"],
    ["short body", { body: "too short" }, "body"],
    ["unknown category", { category: "memes" }, "category"],
    ["invalid band", { resultBand: "7.3" }, "resultBand"],
    ["future month", { resultBand: "7", resultMonth: monthsFromNow(2) }, "resultMonth"],
    ["very old month", { resultBand: "7", resultMonth: "2010-01" }, "resultMonth"],
    ["month without band", { resultMonth: monthsFromNow(-1) }, "resultBand"],
  ])("rejects %s", (_l, patch, field) => {
    const r = postSchema.safeParse({ ...valid, ...patch });
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path[0])).toContain(field);
  });
});

describe("comment and report schemas", () => {
  it("require some text", () => {
    expect(commentSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(commentSchema.safeParse({ body: "Thanks!" }).success).toBe(true);
    expect(reportSchema.safeParse({ reason: "x" }).success).toBe(false);
    expect(reportSchema.safeParse({ reason: "spam link" }).success).toBe(true);
  });
});

describe("sanitizeSearch", () => {
  it("keeps letters, numbers and spaces only (safe for PostgREST filters)", () => {
    expect(sanitizeSearch("band 7.5, speaking)(or=1")).toBe("band 7 5 speaking or 1");
    expect(sanitizeSearch("  Писать   эссе ")).toBe("Писать эссе");
    expect(sanitizeSearch("o'zbek")).toBe("o'zbek");
    expect(sanitizeSearch(null)).toBe("");
    expect(sanitizeSearch("a".repeat(100))).toHaveLength(60);
  });
});

describe("community display", () => {
  it("shows first name and last initial, never more", () => {
    expect(communityDisplayName("Abubakir Odilov")).toBe("Abubakir O.");
    expect(communityDisplayName("Madonna")).toBe("Madonna");
    expect(communityDisplayName("  ")).toBe("IELTS learner");
    expect(communityDisplayName(null)).toBe("IELTS learner");
  });

  it("gives each user a stable avatar colour", () => {
    expect(avatarTone("user-1")).toBe(avatarTone("user-1"));
  });

  it("has unique categories matching the DB constraint", () => {
    const ids = COMMUNITY_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual(["exam_story", "tips", "question", "resources", "study_buddy", "motivation"]);
    expect(categoryById("tips")?.label).toBe("Tips & strategies");
  });
});
