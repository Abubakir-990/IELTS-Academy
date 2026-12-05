import { describe, it, expect } from "vitest";
import { exceedsWordLimit, isAnswerCorrect } from "@/lib/scoring/answers";
import listening1 from "../../supabase/seed/content/listening-1.mjs";
import listening2 from "../../supabase/seed/content/listening-2.mjs";
import academic1 from "../../supabase/seed/content/reading-academic-1.mjs";
import academic2 from "../../supabase/seed/content/reading-academic-2.mjs";
import general1 from "../../supabase/seed/content/reading-general-1.mjs";

interface Group { type: string; context?: { word_limit?: string }; questions: { n: number; answer: string[] }[] }
const sections = [
  ...[listening1, listening2].flatMap((t) => t.parts.map((p: { groups: Group[] }) => ({ test: t.slug as string, groups: p.groups }))),
  ...[academic1, academic2, general1].flatMap((t) => t.passages.map((p: { groups: Group[] }) => ({ test: t.slug as string, groups: p.groups }))),
];

describe("seed answer keys", () => {
  it("every accepted answer is self-consistent and within the word limit", () => {
    for (const s of sections) for (const g of s.groups) for (const q of g.questions) {
      for (const a of q.answer) {
        expect(isAnswerCorrect(a, q.answer), `${s.test} Q${q.n} "${a}"`).toBe(true);
        expect(exceedsWordLimit(a, g.context?.word_limit), `${s.test} Q${q.n} "${a}" vs ${g.context?.word_limit}`).toBe(false);
      }
    }
  });

  it("does not reuse the same single answer across a TFNG group too heavily", () => {
    for (const s of sections) for (const g of s.groups) {
      if (g.type !== "true_false_not_given" && g.type !== "yes_no_not_given") continue;
      const distinct = new Set(g.questions.map((q) => q.answer[0]));
      expect(distinct.size, `${s.test} TFNG variety`).toBeGreaterThanOrEqual(3);
    }
  });
});
