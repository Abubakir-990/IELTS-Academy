/** Weakness detection & recommendations, computed only from real results. */
import { QUESTION_TYPE_LABELS, type QuestionType, type Skill } from "@/types/domain";

export interface TypeAccuracy {
  skill: Skill;
  question_type: string;
  total: number;
  correct: number;
}

export interface CriteriaAverages {
  [criterion: string]: number | null;
}

export interface Weakness {
  id: string;
  skill: Skill;
  area: string;
  detail: string;
  severity: number; // 0..1, higher = more urgent
  recommendation: { title: string; href: string };
}

const WRITING_LABELS: Record<string, string> = {
  task_response: "Task achievement / response",
  coherence_cohesion: "Coherence and cohesion",
  lexical_resource: "Lexical resource",
  grammatical_range: "Grammatical range and accuracy",
};
const SPEAKING_LABELS: Record<string, string> = {
  fluency_coherence: "Fluency and coherence",
  lexical_resource: "Lexical resource",
  grammatical_range: "Grammatical range and accuracy",
  pronunciation: "Pronunciation",
};

function recommendationForCriterion(skill: "writing" | "speaking", criterion: string): { title: string; href: string } {
  if (criterion === "grammatical_range") return { title: "Study complex sentences & tenses", href: "/dashboard/grammar" };
  if (criterion === "lexical_resource") return { title: "Build topic vocabulary", href: "/dashboard/vocabulary" };
  if (criterion === "coherence_cohesion") return { title: "Practise linking words & paragraphing", href: "/dashboard/grammar" };
  if (skill === "writing") return { title: "Write a Task 2 essay and compare with feedback", href: "/dashboard/writing?task=2" };
  return { title: "Do a speaking session", href: "/dashboard/speaking" };
}

export function detectWeaknesses(input: {
  typeAccuracy: TypeAccuracy[];
  writing: CriteriaAverages;
  speaking: CriteriaAverages;
  bands: Record<Skill, number | null>;
  targetBand: number | null;
  minAnswers?: number;
}): Weakness[] {
  const out: Weakness[] = [];
  const minAnswers = input.minAnswers ?? 3;
  const target = input.targetBand ?? 6.5;

  for (const row of input.typeAccuracy) {
    if (row.total < minAnswers) continue;
    const acc = row.correct / row.total;
    if (acc >= 0.65) continue;
    const label = QUESTION_TYPE_LABELS[row.question_type as QuestionType] ?? row.question_type;
    out.push({
      id: `type:${row.skill}:${row.question_type}`,
      skill: row.skill,
      area: `${row.skill === "listening" ? "Listening" : "Reading"} · ${label}`,
      detail: `${Math.round(acc * 100)}% correct across ${row.total} questions`,
      severity: Math.min(1, (0.65 - acc) / 0.65 + 0.2),
      recommendation: { title: `Practise ${label.toLowerCase()} questions`, href: `/dashboard/${row.skill}` },
    });
  }

  for (const [skill, criteria, labels] of [
    ["writing", input.writing, WRITING_LABELS],
    ["speaking", input.speaking, SPEAKING_LABELS],
  ] as const) {
    for (const [key, value] of Object.entries(criteria)) {
      if (value === null || value === undefined) continue;
      const gap = target - value;
      if (gap < 0.5) continue;
      out.push({
        id: `crit:${skill}:${key}`,
        skill,
        area: `${skill === "writing" ? "Writing" : "Speaking"} · ${labels[key] ?? key}`,
        detail: `Averaging ${value.toFixed(1)} — ${gap.toFixed(1)} below your target`,
        severity: Math.min(1, gap / 3 + 0.15),
        recommendation: recommendationForCriterion(skill, key),
      });
    }
  }

  for (const [skill, band] of Object.entries(input.bands) as [Skill, number | null][]) {
    if (band === null) continue;
    const gap = target - band;
    if (gap < 1) continue;
    if (out.some((w) => w.skill === skill)) continue; // already covered in detail
    out.push({
      id: `skill:${skill}`,
      skill,
      area: `${skill[0]!.toUpperCase()}${skill.slice(1)} overall`,
      detail: `Estimated ${band.toFixed(1)} vs target ${target.toFixed(1)}`,
      severity: Math.min(1, gap / 3),
      recommendation: { title: `Practise ${skill}`, href: `/dashboard/${skill}` },
    });
  }

  return out.sort((a, b) => b.severity - a.severity);
}

export function averageCriteria<T extends Record<string, unknown>>(rows: T[], keys: string[]): CriteriaAverages {
  const out: CriteriaAverages = {};
  for (const k of keys) {
    const vals = rows.map((r) => Number(r[k])).filter((v) => !Number.isNaN(v));
    out[k] = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
  }
  return out;
}
