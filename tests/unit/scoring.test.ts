import { describe, it, expect } from "vitest";
import {
  normalizeAnswer,
  expandOptional,
  isAnswerCorrect,
  exceedsWordLimit,
  scoreQuestions,
} from "@/lib/scoring/answers";
import {
  rawToBand,
  roundToHalfBand,
  overallBand,
  normalizeBand,
  LISTENING_TABLE,
  ACADEMIC_READING_TABLE,
  GENERAL_READING_TABLE,
  bandToCefr,
  isValidConversionTable,
} from "@/lib/scoring/band";

describe("normalizeAnswer", () => {
  it("lowercases, trims and collapses whitespace", () => {
    expect(normalizeAnswer("  The   Library  ")).toBe("the library");
  });
  it("strips trailing punctuation and smart quotes", () => {
    expect(normalizeAnswer("“Hello.”")).toBe("hello");
    expect(normalizeAnswer("children’s park")).toBe("children's park");
  });
  it("removes thousands separators", () => {
    expect(normalizeAnswer("1,500")).toBe("1500");
    expect(normalizeAnswer("12,000,000")).toBe("12000000");
  });
  it("normalises hyphen spacing", () => {
    expect(normalizeAnswer("part - time")).toBe("part-time");
  });
});

describe("expandOptional", () => {
  it("expands optional words", () => {
    expect(expandOptional("(the) library").map((s) => s.trim())).toEqual(["the library", "library"]);
    expect(expandOptional("(a) city (centre)")).toHaveLength(4);
  });
});

describe("isAnswerCorrect", () => {
  it("accepts alternatives", () => {
    expect(isAnswerCorrect("colour", ["color", "colour"])).toBe(true);
  });
  it("accepts optional words", () => {
    expect(isAnswerCorrect("library", ["(the) library"])).toBe(true);
    expect(isAnswerCorrect("The library", ["(the) library"])).toBe(true);
  });
  it("rejects wrong and blank answers", () => {
    expect(isAnswerCorrect("museum", ["library"])).toBe(false);
    expect(isAnswerCorrect("", ["library"])).toBe(false);
    expect(isAnswerCorrect(null, ["library"])).toBe(false);
  });
  it("accepts TFNG abbreviations only for TFNG keys", () => {
    expect(isAnswerCorrect("NG", ["NOT GIVEN"])).toBe(true);
    expect(isAnswerCorrect("T", ["TRUE"])).toBe(true);
    expect(isAnswerCorrect("f", ["FALSE"])).toBe(true);
    expect(isAnswerCorrect("y", ["YES"])).toBe(true);
    expect(isAnswerCorrect("t", ["temperature"])).toBe(false);
  });
  it("matches letters case-insensitively", () => {
    expect(isAnswerCorrect("c", ["C"])).toBe(true);
  });
  it("matches numbers with separators", () => {
    expect(isAnswerCorrect("1500", ["1,500"])).toBe(true);
  });
});

describe("exceedsWordLimit", () => {
  it("enforces word limits and allows numbers when stated", () => {
    expect(exceedsWordLimit("public library", "NO MORE THAN TWO WORDS")).toBe(false);
    expect(exceedsWordLimit("the public library", "NO MORE THAN TWO WORDS")).toBe(true);
    expect(exceedsWordLimit("25 May", "ONE WORD AND/OR A NUMBER")).toBe(false);
    expect(exceedsWordLimit("anything goes here", undefined)).toBe(false);
  });
});

describe("scoreQuestions", () => {
  it("scores standard questions", () => {
    const qs = [
      { id: "1", groupId: "g", groupType: "short_answer", answers: ["river"] },
      { id: "2", groupId: "g", groupType: "short_answer", answers: ["bridge"] },
    ];
    const { raw, total } = scoreQuestions(qs, new Map([["1", "River"], ["2", "tunnel"]]));
    expect(raw).toBe(1);
    expect(total).toBe(2);
  });

  it("scores choose-TWO groups in any order without double counting", () => {
    const qs = [
      { id: "21", groupId: "m", groupType: "multiple_choice_multi", answers: ["B", "D"] },
      { id: "22", groupId: "m", groupType: "multiple_choice_multi", answers: ["B", "D"] },
    ];
    expect(scoreQuestions(qs, new Map([["21", "D"], ["22", "B"]])).raw).toBe(2);
    expect(scoreQuestions(qs, new Map([["21", "B"], ["22", "B"]])).raw).toBe(1);
    expect(scoreQuestions(qs, new Map([["21", "A"], ["22", "D"]])).raw).toBe(1);
  });
});

describe("band conversion", () => {
  it("converts listening raw scores", () => {
    expect(rawToBand(40, 40, LISTENING_TABLE)).toBe(9);
    expect(rawToBand(30, 40, LISTENING_TABLE)).toBe(7);
    expect(rawToBand(23, 40, LISTENING_TABLE)).toBe(6);
    expect(rawToBand(16, 40, LISTENING_TABLE)).toBe(5);
    expect(rawToBand(0, 40, LISTENING_TABLE)).toBe(0);
  });
  it("uses different academic and general reading tables", () => {
    expect(rawToBand(30, 40, ACADEMIC_READING_TABLE)).toBe(7);
    expect(rawToBand(30, 40, GENERAL_READING_TABLE)).toBe(6);
  });
  it("scales short practice sets to 40", () => {
    expect(rawToBand(10, 10, LISTENING_TABLE)).toBe(9);
    expect(rawToBand(5, 10, LISTENING_TABLE)).toBe(5.5);
  });
  it("clamps out-of-range raw scores", () => {
    expect(rawToBand(50, 40, LISTENING_TABLE)).toBe(9);
    expect(rawToBand(-3, 40, LISTENING_TABLE)).toBe(0);
  });
  it("validates custom tables", () => {
    expect(isValidConversionTable([{ min: 30, band: 7 }])).toBe(true);
    expect(isValidConversionTable([{ min: "x" }])).toBe(false);
    expect(isValidConversionTable(null)).toBe(false);
  });
});

describe("overall band rounding", () => {
  it("rounds .25 up to .5 and .75 up to the next band", () => {
    expect(roundToHalfBand(6.25)).toBe(6.5);
    expect(roundToHalfBand(6.75)).toBe(7);
    expect(roundToHalfBand(6.125)).toBe(6);
    expect(roundToHalfBand(6.6)).toBe(6.5);
  });
  it("averages skills", () => {
    expect(overallBand([6.5, 6.5, 5, 7])).toBe(6.5); // 6.25 → 6.5
    expect(overallBand([4, 3.5, 4, 4])).toBe(4); // 3.875 → 4
    expect(overallBand([6, 6.5, 6.5, 6.5])).toBe(6.5); // 6.375 → 6.5
    expect(overallBand([])).toBeNull();
    expect(overallBand([7, null, undefined])).toBe(7);
  });
  it("normalises AI bands", () => {
    expect(normalizeBand(6.3)).toBe(6.5);
    expect(normalizeBand(11)).toBe(9);
    expect(normalizeBand(-1)).toBe(0);
  });
  it("maps bands to CEFR", () => {
    expect(bandToCefr(7.5)).toBe("C1");
    expect(bandToCefr(6)).toBe("B2");
    expect(bandToCefr(4.5)).toBe("B1");
  });
});
