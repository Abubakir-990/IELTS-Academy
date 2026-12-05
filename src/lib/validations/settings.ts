import { z } from "zod";
import { passwordSchema } from "@/lib/validations/auth";

export function isValidTimeZone(tz: string): boolean {
  if (!tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const preferencesSchema = z.object({
  tutorLanguage: z.enum(["en", "uz", "ru"]),
  explanationLanguage: z.enum(["en", "uz"]),
  timezone: z.string().refine(isValidTimeZone, "Choose a valid time zone"),
  weeklyGoalMinutes: z.coerce.number().int().min(30, "At least 30 minutes").max(3000, "At most 3000 minutes"),
  dailyReminder: z.boolean(),
  reminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM"),
  notifyAchievements: z.boolean(),
  notifyEvaluations: z.boolean(),
  notifyStudyPlan: z.boolean(),
  notifyNewTests: z.boolean(),
  notifyStreak: z.boolean(),
});
export type PreferencesInput = z.input<typeof preferencesSchema>;

export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password").max(72), password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] })
  .refine((v) => v.password !== v.current, { message: "Choose a password different from your current one", path: ["password"] });
