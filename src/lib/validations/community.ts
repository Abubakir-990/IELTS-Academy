import { z } from "zod";
import { CATEGORY_IDS } from "@/config/community";
import { BAND_OPTIONS } from "@/lib/validations/auth";

const emptyToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

export const postSchema = z
  .object({
    category: z.enum(CATEGORY_IDS, { message: "Choose a category" }),
    title: z.string().trim().min(5, "Write a title of at least 5 characters").max(140, "Keep the title under 140 characters"),
    body: z.string().trim().min(20, "Share a bit more — at least 20 characters").max(6000, "Keep it under 6,000 characters"),
    resultBand: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .refine((v) => (BAND_OPTIONS as readonly number[]).includes(v), "Choose a band between 4.0 and 9.0")
        .optional(),
    ),
    resultTrack: z.preprocess(emptyToUndefined, z.enum(["academic", "general"]).optional()),
    /** Month of the real test, "YYYY-MM". */
    resultMonth: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a month")
        .optional(),
    ),
    skill: z.preprocess(emptyToUndefined, z.enum(["listening", "reading", "writing", "speaking"]).optional()),
  })
  .superRefine((v, ctx) => {
    if (v.resultMonth) {
      const [y, m] = v.resultMonth.split("-").map(Number) as [number, number];
      const now = new Date();
      const monthsAgo = (now.getUTCFullYear() - y) * 12 + (now.getUTCMonth() + 1 - m);
      if (monthsAgo < 0) ctx.addIssue({ code: "custom", path: ["resultMonth"], message: "The test month can't be in the future" });
      else if (monthsAgo > 60) ctx.addIssue({ code: "custom", path: ["resultMonth"], message: "Choose a month in the last five years" });
    }
    if (v.resultBand === undefined && (v.resultTrack || v.resultMonth)) {
      ctx.addIssue({ code: "custom", path: ["resultBand"], message: "Add your band too, or clear the result fields" });
    }
  });
export type PostInput = z.input<typeof postSchema>;

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Write a comment first").max(2000, "Keep comments under 2,000 characters"),
});

export const reportSchema = z.object({
  reason: z.string().trim().min(3, "Tell us briefly what's wrong").max(500),
});

/** Free-text search reduced to safe characters for a PostgREST ilike filter. */
export function sanitizeSearch(q: string | undefined | null): string {
  return (q ?? "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}
