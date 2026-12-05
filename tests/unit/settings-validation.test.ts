import { describe, expect, it } from "vitest";
import { changePasswordSchema, isValidTimeZone, preferencesSchema } from "@/lib/validations/settings";

const base = {
  tutorLanguage: "uz",
  explanationLanguage: "en",
  timezone: "Asia/Tashkent",
  weeklyGoalMinutes: 300,
  dailyReminder: true,
  reminderTime: "19:30",
  notifyAchievements: true,
  notifyEvaluations: true,
  notifyStudyPlan: false,
  notifyNewTests: true,
  notifyStreak: false,
} as const;

describe("settings validation", () => {
  it("accepts valid preferences", () => {
    expect(preferencesSchema.safeParse(base).success).toBe(true);
  });

  it("rejects unknown time zones, bad times and out-of-range goals", () => {
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("Europe/London")).toBe(true);
    expect(preferencesSchema.safeParse({ ...base, timezone: "Mars/Olympus" }).success).toBe(false);
    expect(preferencesSchema.safeParse({ ...base, reminderTime: "24:00" }).success).toBe(false);
    expect(preferencesSchema.safeParse({ ...base, weeklyGoalMinutes: 10 }).success).toBe(false);
    expect(preferencesSchema.safeParse({ ...base, tutorLanguage: "de" }).success).toBe(false);
  });

  it("password change requires a strong, matching, different password", () => {
    expect(changePasswordSchema.safeParse({ current: "old-pass1", password: "newpass12", confirm: "newpass12" }).success).toBe(true);
    expect(changePasswordSchema.safeParse({ current: "old-pass1", password: "newpass12", confirm: "newpass13" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ current: "same-pass1", password: "same-pass1", confirm: "same-pass1" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ current: "x", password: "short1", confirm: "short1" }).success).toBe(false);
  });
});
