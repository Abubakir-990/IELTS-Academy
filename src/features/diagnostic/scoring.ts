import "server-only";
import { DIAGNOSTIC_QUESTIONS } from "@/features/diagnostic/questions";
import { bandToCefr } from "@/lib/scoring/band";

/** Index of the correct option per question. Server-only. */
const ANSWER_KEY: Record<string, number> = {
  g1: 1, g2: 1, g3: 1, g4: 1, g5: 2, g6: 1, g7: 1, g8: 1,
  v1: 1, v2: 1, v3: 1, v4: 0, v5: 1, v6: 1, v7: 0, v8: 1,
  r1: 1, r2: 2, r3: 0, r4: 1, r5: 1, r6: 1, r7: 2, r8: 2,
};

/** Harder items (later in each section) carry more weight. */
const WEIGHTS: Record<string, number> = {
  g1: 1, g2: 1, g3: 1, g4: 1.5, g5: 1.5, g6: 2, g7: 2, g8: 1.5,
  v1: 1, v2: 1, v3: 1.5, v4: 1.5, v5: 1.5, v6: 2, v7: 2, v8: 2,
  r1: 1, r2: 1, r3: 1.5, r4: 1, r5: 1, r6: 1.5, r7: 2, r8: 2,
};

export function pctToBand(pct: number): number {
  const table: [number, number][] = [
    [0.95, 8.5], [0.9, 8], [0.84, 7.5], [0.77, 7], [0.69, 6.5], [0.6, 6], [0.5, 5.5], [0.4, 5], [0.3, 4.5],
  ];
  for (const [min, band] of table) if (pct >= min) return band;
  return 4;
}

export function scoreDiagnostic(answers: Record<string, number>) {
  let score = 0;
  let weighted = 0;
  let totalWeight = 0;
  const breakdown: Record<string, { correct: number; total: number }> = {
    grammar: { correct: 0, total: 0 },
    vocabulary: { correct: 0, total: 0 },
    reading: { correct: 0, total: 0 },
  };
  const results: Record<string, boolean> = {};
  for (const q of DIAGNOSTIC_QUESTIONS) {
    const ok = answers[q.id] === ANSWER_KEY[q.id];
    results[q.id] = ok;
    breakdown[q.section]!.total++;
    totalWeight += WEIGHTS[q.id]!;
    if (ok) {
      score++;
      weighted += WEIGHTS[q.id]!;
      breakdown[q.section]!.correct++;
    }
  }
  const band = pctToBand(weighted / totalWeight);
  return { score, total: DIAGNOSTIC_QUESTIONS.length, band, level: bandToCefr(band), breakdown, results };
}
