import { describe, it, expect } from "vitest";
import { baseMime, decideNext, formatCueCard, nextBankQuestion, openingQuestion, partsFor, pendingQuestion, type SessionTurn } from "@/features/speaking/flow";

const answer = (part: 1 | 2 | 3): SessionTurn[] => [
  { part, role: "examiner", text: "Q" },
  { part, role: "candidate", text: "A" },
];

describe("speaking flow", () => {
  it("lists parts per mode", () => {
    expect(partsFor("full")).toEqual([1, 2, 3]);
    expect(partsFor("part2")).toEqual([2]);
  });

  it("stays in part 1 until five answers, then moves to part 2, then 3, then finishes", () => {
    let turns: SessionTurn[] = [];
    for (let i = 0; i < 4; i++) turns = [...turns, ...answer(1)];
    expect(decideNext("full", 1, turns)).toEqual({ done: false, part: 1 });
    turns = [...turns, ...answer(1)];
    expect(decideNext("full", 1, turns)).toEqual({ done: false, part: 2 });
    turns = [...turns, ...answer(2)];
    expect(decideNext("full", 2, turns)).toEqual({ done: false, part: 3 });
    for (let i = 0; i < 4; i++) turns = [...turns, ...answer(3)];
    expect(decideNext("full", 3, turns)).toEqual({ done: true });
  });

  it("finishes a part-2-only session after the long turn", () => {
    expect(decideNext("part2", 2, answer(2))).toEqual({ done: true });
  });

  it("finds the pending examiner question", () => {
    expect(pendingQuestion([])).toBeNull();
    expect(pendingQuestion(answer(1))).toBeNull();
    expect(pendingQuestion([...answer(1), { part: 1, role: "examiner", text: "Next?" }])).toEqual({ index: 2, turn: { part: 1, role: "examiner", text: "Next?" } });
  });

  it("skips bank questions already asked, including with a lead-in", () => {
    const bank = ["Where is your hometown?", "What is it famous for?"];
    const turns: SessionTurn[] = [{ part: 1, role: "examiner", text: openingQuestion(1, "Your hometown", bank[0]!) }];
    expect(nextBankQuestion(bank, turns)).toBe("What is it famous for?");
    expect(nextBankQuestion(bank, [...turns, { part: 1, role: "examiner", text: "What is it famous for?" }])).toBeNull();
  });

  it("formats cue cards and MIME types", () => {
    expect(formatCueCard({ task: "Describe a place.", points: ["where", "why"], ending: "and explain why." })).toContain("• where");
    expect(baseMime("audio/webm;codecs=opus")).toBe("audio/webm");
  });
});
