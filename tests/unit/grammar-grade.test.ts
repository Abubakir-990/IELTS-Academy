import { describe, it, expect } from "vitest";
import { gradeGrammar } from "@/features/grammar/grade";

const keys = {
  q1: { answers: ["fell"], explanation: "Past simple." },
  q2: { answers: ["have risen"], explanation: "Present perfect." },
  q3: { answers: ["as a result", "consequently"] },
};

describe("gradeGrammar", () => {
  it("grades case- and whitespace-insensitively and accepts alternatives", () => {
    const r = gradeGrammar(keys, { q1: " Fell ", q2: "have  risen.", q3: "Consequently" });
    expect(r.score).toBe(3);
    expect(r.total).toBe(3);
  });

  it("marks blanks and wrong answers incorrect and ignores unknown ids", () => {
    const r = gradeGrammar(keys, { q1: "has fallen", q9: "anything" });
    expect(r.score).toBe(0);
    expect(r.results.find((x) => x.id === "q2")?.given).toBeNull();
    expect(r.results.map((x) => x.id)).toEqual(["q1", "q2", "q3"]);
  });
});
