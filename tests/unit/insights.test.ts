import { describe, it, expect } from "vitest";
import { detectWeaknesses, averageCriteria } from "@/features/analytics/insights";

const noBands = { listening: null, reading: null, writing: null, speaking: null };

describe("detectWeaknesses", () => {
  it("returns nothing for a new account with no data", () => {
    expect(detectWeaknesses({ typeAccuracy: [], writing: {}, speaking: {}, bands: noBands, targetBand: 7 })).toEqual([]);
  });

  it("flags low-accuracy question types with enough answers only", () => {
    const w = detectWeaknesses({
      typeAccuracy: [
        { skill: "reading", question_type: "true_false_not_given", total: 10, correct: 4 },
        { skill: "reading", question_type: "matching_headings", total: 2, correct: 0 },
        { skill: "listening", question_type: "map_labelling", total: 6, correct: 5 },
      ],
      writing: {},
      speaking: {},
      bands: noBands,
      targetBand: 7,
    });
    expect(w).toHaveLength(1);
    expect(w[0]!.area).toContain("True / False / Not Given");
    expect(w[0]!.detail).toBe("40% correct across 10 questions");
  });

  it("flags writing criteria below target and sorts by severity", () => {
    const w = detectWeaknesses({
      typeAccuracy: [],
      writing: { task_response: 6.5, grammatical_range: 5, lexical_resource: 6 },
      speaking: {},
      bands: noBands,
      targetBand: 7,
    });
    expect(w.map((x) => x.id)).toEqual(["crit:writing:grammatical_range", "crit:writing:lexical_resource", "crit:writing:task_response"]);
    expect(w[0]!.recommendation.href).toBe("/dashboard/grammar");
  });

  it("adds skill-level gaps not already covered", () => {
    const w = detectWeaknesses({
      typeAccuracy: [],
      writing: {},
      speaking: {},
      bands: { listening: 5, reading: 7, writing: null, speaking: null },
      targetBand: 7,
    });
    expect(w.map((x) => x.id)).toEqual(["skill:listening"]);
  });
});

describe("averageCriteria", () => {
  it("averages numeric columns and handles empty input", () => {
    expect(averageCriteria([{ a: "6.0" }, { a: 7 }], ["a", "b"])).toEqual({ a: 6.5, b: null });
  });
});
