import "server-only";
import { generateJson, getSystemPrompt } from "@/lib/ai/gemini";
import { DEFAULT_PROMPTS } from "@/lib/ai/prompts";
import { coachNoteSchema } from "@/lib/ai/schemas";
import { isAiConfigured } from "@/lib/server-env";
import { getSkillBands } from "@/features/analytics/bands";
import type { Viewer } from "@/lib/auth/session";

/** StudyPlanGenerator — optional AI coach note on top of the deterministic plan. */
export async function writeCoachNote(viewer: Viewer): Promise<string | null> {
  if (!isAiConfigured()) return null;
  const p = viewer.profile;
  const bands = await getSkillBands(p.id);
  const system = await getSystemPrompt("study_plan_generator", DEFAULT_PROMPTS.study_plan_generator);
  const facts = {
    target_band: p.target_band,
    exam_track: p.exam_track,
    exam_date: p.exam_date,
    daily_minutes: p.daily_study_minutes,
    weakest_skill_self_reported: p.weakest_skill,
    current_estimates: bands.current,
    overall_estimate: bands.overall,
  };
  const res = await generateJson({
    feature: "study_plan",
    userId: p.id,
    system,
    parts: [{ text: `Learner data (JSON): ${JSON.stringify(facts)}` }],
    schema: coachNoteSchema,
    temperature: 0.6,
    maxOutputTokens: 600,
    timeoutMs: 25_000,
    retries: 1,
  });
  return res.note;
}
