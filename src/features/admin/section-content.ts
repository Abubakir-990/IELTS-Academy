/**
 * Section content format used by the admin test editor. It mirrors the seed
 * content files (supabase/seed/content/*.mjs) so the same rules apply.
 */
import { z } from "zod";
import type { QuestionType } from "@/types/domain";

const QUESTION_TYPES = [
  "multiple_choice",
  "multiple_choice_multi",
  "matching",
  "map_labelling",
  "plan_labelling",
  "form_completion",
  "note_completion",
  "table_completion",
  "sentence_completion",
  "summary_completion",
  "flow_chart_completion",
  "diagram_labelling",
  "short_answer",
  "true_false_not_given",
  "yes_no_not_given",
  "matching_headings",
  "matching_information",
  "matching_features",
  "matching_sentence_endings",
] as const satisfies readonly QuestionType[];

const option = z.tuple([z.string().trim().min(1).max(8), z.string().trim().min(1).max(500)]);

const question = z.object({
  n: z.number().int().min(1).max(200),
  prompt: z.string().max(1000).optional(),
  options: z.array(option).max(12).optional(),
  answer: z.array(z.string().trim().min(1).max(120)).min(1).max(10),
  explanation: z.string().max(1000).optional(),
});

const group = z.object({
  type: z.enum(QUESTION_TYPES),
  instructions: z.string().trim().min(3).max(2000),
  passage: z.number().int().min(0).max(5).optional(),
  context: z
    .object({
      title: z.string().max(300).optional(),
      word_limit: z.string().max(120).optional(),
      template: z.string().max(6000).optional(),
      steps: z.array(z.string().max(500)).max(20).optional(),
      table: z.object({ headers: z.array(z.string().max(200)).max(8), rows: z.array(z.array(z.string().max(500)).max(8)).max(20) }).optional(),
      image_url: z.string().max(500).optional(),
      choose: z.number().int().min(1).max(5).optional(),
    })
    .passthrough()
    .optional(),
  options: z.array(option).max(20).optional(),
  questions: z.array(question).min(1).max(40),
});

export const sectionContentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  instructions: z.string().max(2000).optional(),
  duration_minutes: z.number().int().min(1).max(120).nullable().optional(),
  passages: z
    .array(z.object({ title: z.string().trim().min(1).max(200), subtitle: z.string().max(300).optional(), body: z.string().trim().min(50).max(20000) }))
    .max(5)
    .optional(),
  groups: z.array(group).min(1).max(20),
});
export type SectionContent = z.infer<typeof sectionContentSchema>;

const TFNG = new Set(["true_false_not_given", "yes_no_not_given"]);
const TFNG_ANSWERS: Record<string, string[]> = {
  true_false_not_given: ["TRUE", "FALSE", "NOT GIVEN"],
  yes_no_not_given: ["YES", "NO", "NOT GIVEN"],
};

/** Semantic checks beyond the schema. Returns human-readable problems (empty = valid). */
export function checkSectionContent(content: SectionContent, opts: { skill: "listening" | "reading" }): string[] {
  const problems: string[] = [];
  const seen = new Set<number>();
  let prev = 0;
  const passageCount = content.passages?.length ?? 0;

  if (opts.skill === "reading" && passageCount === 0) problems.push("Reading sections need at least one passage.");
  if (opts.skill === "listening" && passageCount > 0) problems.push("Listening sections can't have reading passages.");

  content.groups.forEach((g, gi) => {
    const label = `Group ${gi + 1}`;
    if (g.passage !== undefined && g.passage >= passageCount) problems.push(`${label}: passage ${g.passage} does not exist (passages are numbered from 0).`);
    const groupKeys = (g.options ?? []).map(([k]) => k);
    if (new Set(groupKeys).size !== groupKeys.length) problems.push(`${label}: duplicate option keys.`);
    for (const q of g.questions) {
      const ql = `Q${q.n}`;
      if (seen.has(q.n)) problems.push(`${ql}: duplicate question number.`);
      if (q.n <= prev) problems.push(`${ql}: questions must be numbered in increasing order.`);
      seen.add(q.n);
      prev = q.n;
      if (TFNG.has(g.type)) {
        for (const a of q.answer) if (!TFNG_ANSWERS[g.type]!.includes(a.toUpperCase())) problems.push(`${ql}: answer must be one of ${TFNG_ANSWERS[g.type]!.join(", ")}.`);
        continue;
      }
      const own = (q.options ?? []).map(([k]) => k);
      const keys = own.length ? own : groupKeys;
      if (keys.length) for (const a of q.answer) if (!keys.includes(a)) problems.push(`${ql}: answer "${a}" is not one of the option keys (${keys.join(", ")}).`);
      if ((g.type === "multiple_choice" || g.type === "multiple_choice_multi") && keys.length === 0) problems.push(`${ql}: multiple-choice questions need options.`);
      const ctx = g.context;
      if (ctx?.template && !ctx.template.includes(`{{${q.n}}}`)) problems.push(`${ql}: gap {{${q.n}}} is missing from the template.`);
      if (ctx?.steps && !ctx.steps.some((s) => s.includes(`{{${q.n}}}`))) problems.push(`${ql}: gap {{${q.n}}} is missing from the flow-chart steps.`);
      if (ctx?.table && !ctx.table.rows.flat().some((c) => c.includes(`{{${q.n}}}`))) problems.push(`${ql}: gap {{${q.n}}} is missing from the table.`);
      if (!keys.length && !ctx?.template && !ctx?.steps && !ctx?.table && !q.prompt) problems.push(`${ql}: needs a prompt or a gap in the group context.`);
    }
  });
  return problems;
}

/** Parse + check JSON text from the editor. */
export function parseSectionContent(text: string, skill: "listening" | "reading"): { ok: true; content: SectionContent } | { ok: false; problems: string[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, problems: [`Invalid JSON: ${(e as Error).message}`] };
  }
  const parsed = sectionContentSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, problems: parsed.error.issues.slice(0, 15).map((i) => `${i.path.join(".") || "content"}: ${i.message}`) };
  }
  const problems = checkSectionContent(parsed.data, { skill });
  return problems.length ? { ok: false, problems } : { ok: true, content: parsed.data };
}
