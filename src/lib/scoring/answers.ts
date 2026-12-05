/**
 * Answer normalisation and matching for objective IELTS questions.
 *
 * - Case-insensitive, whitespace-collapsed, punctuation-tolerant.
 * - Accepts any listed alternative.
 * - "(the) library" style keys expand to "the library" and "library".
 * - Numbers tolerate thousands separators ("1,500" == "1500").
 * - TRUE/FALSE/NOT GIVEN style keys accept their abbreviations only when the
 *   answer key itself is one of those canonical values.
 */

const SMART_QUOTES = /[‘’‛′]/g;
const SMART_DQUOTES = /[“”‟″]/g;
const DASHES = /[‐-―]/g;

export function normalizeAnswer(input: string): string {
  return input
    .normalize("NFKC")
    .replace(SMART_QUOTES, "'")
    .replace(SMART_DQUOTES, '"')
    .replace(DASHES, "-")
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/[.,;:!?"]+$/g, "")
    .replace(/^["']+|["']+$/g, "")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** Expand optional segments: "(the) city (centre)" → 4 variants. */
export function expandOptional(key: string): string[] {
  const match = key.match(/\(([^()]*)\)/);
  if (!match) return [key];
  const [full, inner] = match;
  const withPart = key.replace(full, inner!);
  const withoutPart = key.replace(full, "");
  return [...expandOptional(withPart), ...expandOptional(withoutPart)];
}

const TFNG_ALIASES: Record<string, string> = {
  t: "true",
  true: "true",
  f: "false",
  false: "false",
  ng: "not given",
  "not given": "not given",
  y: "yes",
  yes: "yes",
  n: "no",
  no: "no",
};

const TFNG_CANONICAL = new Set(["true", "false", "not given", "yes", "no"]);

function canonical(value: string, keyIsTfng: boolean): string {
  const n = normalizeAnswer(value);
  if (keyIsTfng && TFNG_ALIASES[n]) return TFNG_ALIASES[n]!;
  return n;
}

/** Build the full set of accepted normalised answers for an answer key. */
export function acceptedSet(keys: string[]): Set<string> {
  const out = new Set<string>();
  for (const k of keys) {
    for (const variant of expandOptional(k)) {
      const n = normalizeAnswer(variant);
      if (n) out.add(n);
    }
  }
  return out;
}

export function isAnswerCorrect(userAnswer: string | null | undefined, keys: string[]): boolean {
  if (!userAnswer || !userAnswer.trim() || keys.length === 0) return false;
  const accepted = acceptedSet(keys);
  const keyIsTfng = [...accepted].every((k) => TFNG_CANONICAL.has(k));
  return accepted.has(canonical(userAnswer, keyIsTfng));
}

/** Word-limit checker for completion questions ("NO MORE THAN TWO WORDS AND/OR A NUMBER"). */
export function exceedsWordLimit(answer: string, limit: string | undefined): boolean {
  if (!limit) return false;
  const words: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
  const m = limit.toUpperCase().match(/\b(ONE|TWO|THREE|FOUR|FIVE)\s+WORDS?\b/);
  if (!m) return false;
  const max = words[m[1]!]!;
  const allowsNumber = /NUMBER/i.test(limit);
  const tokens = normalizeAnswer(answer).split(" ").filter(Boolean);
  const wordTokens = allowsNumber ? tokens.filter((t) => !/^\d[\d.,/:-]*$/.test(t)) : tokens;
  return wordTokens.length > max;
}

export interface ScorableQuestion {
  id: string;
  groupId: string;
  groupType: string;
  answers: string[];
  points?: number;
}

export interface ScoredQuestion {
  questionId: string;
  correct: boolean;
}

/**
 * Score a set of questions. "Choose TWO/THREE" groups (multiple_choice_multi)
 * share one answer set: each correct, distinct letter earns one mark in any
 * order, capped at the number of questions in the group.
 */
export function scoreQuestions(
  questions: ScorableQuestion[],
  userAnswers: Map<string, string | null | undefined>,
): { results: ScoredQuestion[]; raw: number; total: number } {
  const results: ScoredQuestion[] = [];
  const multiGroups = new Map<string, ScorableQuestion[]>();

  for (const q of questions) {
    if (q.groupType === "multiple_choice_multi") {
      const list = multiGroups.get(q.groupId) ?? [];
      list.push(q);
      multiGroups.set(q.groupId, list);
      continue;
    }
    results.push({ questionId: q.id, correct: isAnswerCorrect(userAnswers.get(q.id), q.answers) });
  }

  for (const group of multiGroups.values()) {
    const correctSet = acceptedSet(group.flatMap((q) => q.answers));
    const used = new Set<string>();
    for (const q of group) {
      const ans = userAnswers.get(q.id);
      const n = ans ? normalizeAnswer(ans) : "";
      const ok = !!n && correctSet.has(n) && !used.has(n);
      if (ok) used.add(n);
      results.push({ questionId: q.id, correct: ok });
    }
  }

  const pointsById = new Map(questions.map((q) => [q.id, q.points ?? 1]));
  const raw = results.reduce((sum, r) => sum + (r.correct ? pointsById.get(r.questionId)! : 0), 0);
  const total = questions.reduce((sum, q) => sum + (q.points ?? 1), 0);
  return { results, raw, total };
}
