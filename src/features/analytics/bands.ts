import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import type { Skill } from "@/types/domain";
import { overallBand } from "@/lib/scoring/band";

export interface SkillBandSnapshot {
  current: Record<Skill, number | null>;
  previous: Record<Skill, number | null>;
  overall: number | null;
  diagnostic: number | null;
}

/**
 * Latest and previous band per skill, from the user's real progress records.
 * Overall = mean of known skill bands; falls back to the latest diagnostic.
 */
export async function getSkillBands(userId: string): Promise<SkillBandSnapshot> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("progress_records")
    .select("skill, band, source_type, recorded_at")
    .eq("user_id", userId)
    .not("band", "is", null)
    .in("skill", ["listening", "reading", "writing", "speaking", "overall"])
    .order("recorded_at", { ascending: false })
    .limit(400);

  const current: Record<Skill, number | null> = { listening: null, reading: null, writing: null, speaking: null };
  const previous: Record<Skill, number | null> = { listening: null, reading: null, writing: null, speaking: null };
  let diagnostic: number | null = null;
  for (const row of data ?? []) {
    const band = Number(row.band);
    if (row.skill === "overall") {
      if (row.source_type === "diagnostic" && diagnostic === null) diagnostic = band;
      continue;
    }
    const s = row.skill as Skill;
    if (current[s] === null) current[s] = band;
    else if (previous[s] === null) previous[s] = band;
  }
  const known = Object.values(current).filter((b): b is number => b !== null);
  const overall = known.length > 0 ? overallBand(known) : diagnostic;
  return { current, previous, overall, diagnostic };
}
