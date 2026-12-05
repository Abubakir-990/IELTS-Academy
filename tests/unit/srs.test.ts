import { describe, it, expect } from "vitest";
import { INITIAL_SRS, MASTERED_INTERVAL_DAYS, previewIntervals, review, type SrsState } from "@/features/vocabulary/srs";

const now = new Date("2026-12-05T10:00:00Z");

describe("spaced repetition", () => {
  it("schedules first successful reviews at 1 then 6 days", () => {
    const a = review(INITIAL_SRS, "good", now);
    expect(a.intervalDays).toBe(1);
    expect(a.status).toBe("learning");
    const b = review(a, "good", now);
    expect(b.intervalDays).toBe(6);
    const c = review(b, "good", now);
    expect(c.intervalDays).toBeGreaterThan(6);
  });

  it("resets on 'again' and re-shows in 10 minutes", () => {
    const learned: SrsState = { easeFactor: 2.5, intervalDays: 15, repetitions: 4, lapses: 0 };
    const r = review(learned, "again", now);
    expect(r.intervalDays).toBe(0);
    expect(r.repetitions).toBe(0);
    expect(r.lapses).toBe(1);
    expect(r.dueAt.getTime() - now.getTime()).toBe(10 * 60_000);
    expect(r.easeFactor).toBeLessThan(2.5);
  });

  it("never lets ease drop below 1.3", () => {
    let s: SrsState = INITIAL_SRS;
    for (let i = 0; i < 20; i++) s = review(s, "again", now);
    expect(s.easeFactor).toBe(1.3);
  });

  it("marks words as difficult after repeated lapses", () => {
    let s: SrsState = INITIAL_SRS;
    for (let i = 0; i < 4; i++) s = review(s, "again", now);
    expect(review(s, "again", now).status).toBe("difficult");
  });

  it("marks words as mastered once the interval reaches 21 days", () => {
    let s = review(INITIAL_SRS, "easy", now);
    let guard = 0;
    while (s.intervalDays < MASTERED_INTERVAL_DAYS && guard++ < 10) s = review(s, "easy", now);
    expect(s.status).toBe("mastered");
  });

  it("orders the button previews sensibly", () => {
    const p = previewIntervals({ easeFactor: 2.5, intervalDays: 6, repetitions: 2, lapses: 0 }, now);
    expect(p.again).toBe("10m");
    const days = (x: string) => (x.endsWith("d") ? Number(x.slice(0, -1)) : x.endsWith("mo") ? Number(x.slice(0, -2)) * 30 : 0);
    expect(days(p.hard)).toBeLessThan(days(p.good));
    expect(days(p.good)).toBeLessThan(days(p.easy));
  });
});
