import { z } from "zod";

export const BAND_OPTIONS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9] as const;

const bandSchema = z.coerce
  .number({ message: "Choose a target band" })
  .refine((v) => (BAND_OPTIONS as readonly number[]).includes(v), "Choose a band between 4.0 and 9.0");

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
  .regex(/[a-z]/i, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

const optionalDate = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Enter a valid date")
  .refine((v) => {
    if (!v) return true;
    const d = new Date(`${v}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d.getTime() >= today.getTime() && d.getFullYear() <= today.getFullYear() + 3;
  }, "Choose a date in the next three years");

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  password: passwordSchema,
  nativeLanguage: z.string().trim().min(2, "Enter your native language").max(60),
  englishLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"], { message: "Choose your current level" }),
  targetBand: bandSchema,
  examTrack: z.enum(["academic", "general"], { message: "Choose Academic or General Training" }),
  examDate: optionalDate,
  acceptTerms: z.literal(true, { message: "You must accept the terms to continue" }),
});
export type RegisterInput = z.input<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password").max(72),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

/** One-time email code. Supabase sends 6 digits by default (configurable up to 10). */
export const verifyCodeSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  code: z
    .string()
    .transform((v) => v.replace(/\s+/g, ""))
    .refine((v) => /^\d{6,10}$/.test(v), "Enter the code from the email"),
});

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] });

export const onboardingSchema = z.object({
  englishLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  targetBand: bandSchema,
  examTrack: z.enum(["academic", "general"]),
  examDate: optionalDate,
  dailyStudyMinutes: z.coerce.number().int().min(10).max(480),
  weakestSkill: z.enum(["listening", "reading", "writing", "speaking"]),
});
export type OnboardingInput = z.input<typeof onboardingSchema>;

export const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  nativeLanguage: z.string().trim().min(2).max(60),
  englishLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  targetBand: bandSchema,
  examTrack: z.enum(["academic", "general"]),
  examDate: optionalDate,
  dailyStudyMinutes: z.coerce.number().int().min(10).max(480),
  weakestSkill: z.enum(["listening", "reading", "writing", "speaking"]),
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(120),
  email: z.string().trim().email("Enter a valid email address").max(254),
  subject: z.string().trim().min(1, "Enter a subject").max(160),
  message: z.string().trim().min(10, "Write at least 10 characters").max(5000),
  // Honeypot: must stay empty.
  website: z.string().max(0).optional(),
});
