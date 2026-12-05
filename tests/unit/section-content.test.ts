import { describe, expect, it } from "vitest";
import { checkSectionContent, parseSectionContent, sectionContentSchema } from "@/features/admin/section-content";
// Seed content is the reference format for the admin editor.
import listening1 from "../../supabase/seed/content/listening-1.mjs";
import listening2 from "../../supabase/seed/content/listening-2.mjs";
import academic1 from "../../supabase/seed/content/reading-academic-1.mjs";
import academic2 from "../../supabase/seed/content/reading-academic-2.mjs";
import general1 from "../../supabase/seed/content/reading-general-1.mjs";

type Seed = Record<string, unknown>;
const listeningSections = [listening1, listening2].flatMap((t: Seed) => (t.parts as Seed[]).map((p) => ({ title: p.title, instructions: p.instructions, groups: p.groups })));
const readingSections = [academic1, academic2, general1].flatMap((t: Seed) =>
  (t.passages as Seed[]).map((s) => ({ title: s.title, instructions: s.instructions, passages: (s.passages as Seed[] | undefined) ?? [s.passage], groups: s.groups })),
);

describe("section content format", () => {
  it("accepts every seed listening section", () => {
    for (const s of listeningSections) {
      const res = parseSectionContent(JSON.stringify(s), "listening");
      expect(res.ok ? [] : res.problems, String(s.title)).toEqual([]);
    }
  });

  it("accepts every seed reading section", () => {
    for (const s of readingSections) {
      const res = parseSectionContent(JSON.stringify(s), "reading");
      expect(res.ok ? [] : res.problems, String(s.title)).toEqual([]);
    }
  });

  it("reports broken JSON, bad numbering, wrong keys and missing gaps", () => {
    expect(parseSectionContent("{", "listening")).toMatchObject({ ok: false });
    const content = sectionContentSchema.parse({
      title: "Part 1",
      groups: [
        { type: "multiple_choice", instructions: "Choose A, B or C.", questions: [{ n: 2, prompt: "Q", options: [["A", "a"], ["B", "b"]], answer: ["C"] }] },
        { type: "note_completion", instructions: "Complete the notes.", context: { template: "Name: {{1}}" }, questions: [{ n: 1, answer: ["x"] }, { n: 3, answer: ["y"] }] },
        { type: "true_false_not_given", instructions: "TFNG", questions: [{ n: 4, prompt: "S", answer: ["MAYBE"] }] },
      ],
    });
    const problems = checkSectionContent(content, { skill: "listening" }).join("\n");
    expect(problems).toMatch(/Q2: answer "C" is not one of the option keys/);
    expect(problems).toMatch(/Q1: questions must be numbered in increasing order/);
    expect(problems).toMatch(/Q3: gap \{\{3\}\} is missing/);
    expect(problems).toMatch(/Q4: answer must be one of TRUE, FALSE, NOT GIVEN/);
  });

  it("requires passages for reading but forbids them for listening", () => {
    const base = { title: "S", groups: [{ type: "short_answer", instructions: "Answer.", questions: [{ n: 1, prompt: "Q?", answer: ["a"] }] }] };
    expect(checkSectionContent(sectionContentSchema.parse(base), { skill: "reading" })).toContain("Reading sections need at least one passage.");
    const withPassage = sectionContentSchema.parse({ ...base, passages: [{ title: "P", body: "x ".repeat(40) }] });
    expect(checkSectionContent(withPassage, { skill: "listening" })).toContain("Listening sections can't have reading passages.");
  });
});
