import { describe, it, expect } from "vitest";
import { initialProgress, canWriteSkill, advance, rollForwardExpired, skillDeadline, skillTimings } from "@/features/tests/timing";

const t0 = new Date("2026-12-05T10:00:00Z");
const minutes = { listening: 30, reading: 60, writing: 60 };
const order = ["listening", "reading", "writing"] as const;

describe("exam timing", () => {
  it("opens the first skill immediately", () => {
    const p = initialProgress([...order], t0);
    expect(p.current).toBe("listening");
    expect(skillDeadline(p, "listening", minutes)?.toISOString()).toBe("2026-12-05T10:30:00.000Z");
  });

  it("allows writing within time plus grace, rejects afterwards", () => {
    const p = initialProgress([...order], t0);
    const at = (m: number, s = 0) => new Date(t0.getTime() + m * 60_000 + s * 1000);
    expect(canWriteSkill({ progress: p, skill: "listening", minutes, mode: "exam", now: at(30, 30) }).ok).toBe(true);
    expect(canWriteSkill({ progress: p, skill: "listening", minutes, mode: "exam", now: at(31) }).ok).toBe(false);
    expect(canWriteSkill({ progress: p, skill: "reading", minutes, mode: "exam", now: at(5) }).ok).toBe(false);
  });

  it("practice mode has no time limit but respects closed skills", () => {
    const p = initialProgress([...order], t0);
    expect(canWriteSkill({ progress: p, skill: "reading", minutes, mode: "practice", now: new Date("2027-01-01") }).ok).toBe(true);
    const closed = advance(p, t0);
    expect(canWriteSkill({ progress: closed, skill: "listening", minutes, mode: "practice", now: t0 }).ok).toBe(false);
  });

  it("advances through skills", () => {
    let p = initialProgress([...order], t0);
    p = advance(p, new Date("2026-12-05T10:20:00Z"));
    expect(p.current).toBe("reading");
    expect(p.started.reading).toBe("2026-12-05T10:20:00.000Z");
    p = advance(advance(p, t0), t0);
    expect(p.current).toBeNull();
  });

  it("rolls forward expired skills using their deadlines", () => {
    const p = initialProgress([...order], t0);
    const r = rollForwardExpired(p, minutes, new Date("2026-12-05T11:45:00Z"));
    // listening ends 10:30, reading 10:30→11:30, writing 11:30→12:30
    expect(r.progress.current).toBe("writing");
    expect(r.progress.started.writing).toBe("2026-12-05T11:30:00.000Z");
    expect(r.finished).toBe(false);
    const done = rollForwardExpired(p, minutes, new Date("2026-12-05T13:00:00Z"));
    expect(done.finished).toBe(true);
  });
});

describe("skillTimings", () => {
  it("sums section durations per skill and orders skills", () => {
    const r = skillTimings([
      { skill: "reading", durationMinutes: 20 },
      { skill: "listening", durationMinutes: 8 },
      { skill: "reading", durationMinutes: 20 },
      { skill: "writing", durationMinutes: null },
      { skill: "speaking", durationMinutes: 14 },
    ]);
    expect(r.order).toEqual(["listening", "reading", "writing"]);
    expect(r.minutes).toEqual({ listening: 8, reading: 40, writing: 60 });
  });
});
