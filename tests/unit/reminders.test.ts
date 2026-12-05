import { describe, expect, it } from "vitest";
import { isReminderDue } from "@/features/notifications/reminders";

// 2026-12-05 15:30 UTC = 20:30 in Tashkent (UTC+5)
const now = new Date("2026-12-05T15:30:00Z");

describe("isReminderDue", () => {
  it("fires after the local reminder time when the learner hasn't studied", () => {
    expect(isReminderDue({ timezone: "Asia/Tashkent", reminderTime: "19:00", lastActiveDate: "2026-12-04", lastReminderAt: null }, now)).toBe(true);
  });
  it("waits until the local reminder time", () => {
    expect(isReminderDue({ timezone: "Asia/Tashkent", reminderTime: "21:00:00", lastActiveDate: null, lastReminderAt: null }, now)).toBe(false);
    // 15:30 UTC is 10:30 in New York
    expect(isReminderDue({ timezone: "America/New_York", reminderTime: "19:00", lastActiveDate: null, lastReminderAt: null }, now)).toBe(false);
  });
  it("skips learners who already studied today", () => {
    expect(isReminderDue({ timezone: "Asia/Tashkent", reminderTime: "19:00", lastActiveDate: "2026-12-05", lastReminderAt: null }, now)).toBe(false);
  });
  it("sends at most one reminder per local day", () => {
    expect(isReminderDue({ timezone: "Asia/Tashkent", reminderTime: "19:00", lastActiveDate: null, lastReminderAt: "2026-12-05T14:05:00Z" }, now)).toBe(false);
    expect(isReminderDue({ timezone: "Asia/Tashkent", reminderTime: "19:00", lastActiveDate: null, lastReminderAt: "2026-12-04T14:05:00Z" }, now)).toBe(true);
  });
  it("falls back to UTC for an invalid time zone", () => {
    expect(isReminderDue({ timezone: "Not/AZone", reminderTime: "15:00", lastActiveDate: null, lastReminderAt: null }, now)).toBe(true);
  });
});
