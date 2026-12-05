import { describe, it, expect } from "vitest";
import { generateStudyPlan, skillPriorities, addDays, diffDays, type PlanInputs } from "@/features/study-plans/generator";

const base: PlanInputs = {
  startDate: "2026-12-07",
  examDate: null,
  targetBand: 7,
  dailyMinutes: 60,
  weakestSkill: "writing",
  bands: { listening: 6.5, reading: 6.5, writing: 5.5, speaking: 6 },
  overallEstimate: 6,
  examTrack: "academic",
};

describe("date helpers", () => {
  it("adds and diffs days across month boundaries", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(diffDays("2026-12-30", "2027-01-02")).toBe(3);
  });
});

describe("skillPriorities", () => {
  it("ranks the biggest gap and weakest skill first", () => {
    const p = skillPriorities(base);
    expect(p[0]!.skill).toBe("writing");
    expect(p[0]!.gap).toBe(1.5);
  });
  it("falls back to the overall estimate when a skill band is unknown", () => {
    const p = skillPriorities({ ...base, bands: { listening: null, reading: null, writing: null, speaking: null }, weakestSkill: null });
    expect(p.every((x) => x.gap === 1)).toBe(true);
  });
});

describe("generateStudyPlan", () => {
  it("creates a 14-day plan when no exam date is set", () => {
    const plan = generateStudyPlan(base);
    expect(plan.startDate).toBe("2026-12-07");
    expect(plan.endDate).toBe("2026-12-20");
    const days = new Set(plan.tasks.map((t) => t.scheduledDate));
    expect(days.size).toBe(14);
    expect(plan.weeklyGoals).toHaveLength(2);
  });

  it("respects the daily time budget", () => {
    for (const daily of [15, 30, 60, 120]) {
      const plan = generateStudyPlan({ ...base, dailyMinutes: daily });
      const byDay = new Map<string, number>();
      for (const t of plan.tasks) byDay.set(t.scheduledDate, (byDay.get(t.scheduledDate) ?? 0) + t.durationMinutes);
      for (const [, mins] of byDay) expect(mins).toBeLessThanOrEqual(Math.max(daily, 60));
      for (const [, mins] of byDay) expect(mins).toBeGreaterThan(0);
    }
  });

  it("schedules more of the weakest skill than the strongest", () => {
    const plan = generateStudyPlan({ ...base, dailyMinutes: 90 });
    const count = (s: string) => plan.tasks.filter((t) => t.skill === s).length;
    expect(count("writing")).toBeGreaterThan(count("listening"));
  });

  it("shortens the plan before a near exam and includes a mock", () => {
    const plan = generateStudyPlan({ ...base, examDate: "2026-12-17" });
    expect(new Set(plan.tasks.map((t) => t.scheduledDate)).size).toBe(10);
    expect(plan.tasks.some((t) => t.skill === "mock")).toBe(true);
    expect(plan.summary).toContain("10 days");
  });

  it("only links inside the dashboard", () => {
    const plan = generateStudyPlan(base);
    expect(plan.tasks.every((t) => t.href.startsWith("/dashboard"))).toBe(true);
  });

  it("is deterministic", () => {
    expect(generateStudyPlan(base)).toEqual(generateStudyPlan(base));
  });
});
