import { normalizeAnswer } from "@/lib/scoring/answers";

export interface ExerciseKey {
  answers: string[];
  explanation?: string;
}
export interface ExerciseResult {
  id: string;
  correct: boolean;
  given: string | null;
  answers: string[];
  explanation: string | null;
}

/** Grade a grammar quiz against its server-side key. Unknown ids are ignored. */
export function gradeGrammar(keys: Record<string, ExerciseKey>, given: Record<string, string | null | undefined>) {
  const results: ExerciseResult[] = Object.entries(keys).map(([id, key]) => {
    const raw = given[id];
    const value = typeof raw === "string" ? raw.slice(0, 200) : null;
    const accepted = new Set(key.answers.map(normalizeAnswer));
    const correct = !!value && accepted.has(normalizeAnswer(value));
    return { id, correct, given: value, answers: key.answers, explanation: key.explanation ?? null };
  });
  const score = results.filter((r) => r.correct).length;
  return { results, score, total: results.length };
}
