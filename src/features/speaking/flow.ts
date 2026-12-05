/**
 * Pure speaking-session flow: which part comes next, how many questions each
 * part has, and which bank question to fall back to. No I/O, so it is unit-tested.
 */

export type SpeakingMode = "full" | "part1" | "part2" | "part3";
export type PartNo = 1 | 2 | 3;

export interface SessionTurn {
  part: PartNo;
  role: "examiner" | "candidate";
  text: string;
  recordingId?: string;
}

export interface CueCard {
  task: string;
  points: string[];
  ending: string;
}

/** Answers per part for each mode (Part 2 is a single long turn). */
export const QUESTIONS_PER_PART: Record<SpeakingMode, Partial<Record<PartNo, number>>> = {
  full: { 1: 5, 2: 1, 3: 4 },
  part1: { 1: 5 },
  part2: { 2: 1 },
  part3: { 3: 5 },
};

/** Recording limits in seconds. */
export const ANSWER_LIMIT_SECONDS: Record<PartNo, number> = { 1: 60, 2: 120, 3: 90 };
export const PART2_PREP_SECONDS = 60;

export function partsFor(mode: SpeakingMode): PartNo[] {
  return mode === "full" ? [1, 2, 3] : [Number(mode.slice(-1)) as PartNo];
}

export function answeredInPart(turns: SessionTurn[], part: PartNo): number {
  return turns.filter((t) => t.part === part && t.role === "candidate").length;
}

/** The examiner question currently waiting for an answer, with its index in `turns`. */
export function pendingQuestion(turns: SessionTurn[]): { index: number; turn: SessionTurn } | null {
  const last = turns[turns.length - 1];
  if (!last || last.role !== "examiner") return null;
  return { index: turns.length - 1, turn: last };
}

/** After an answer in `currentPart`, decide whether to stay, move on, or finish. */
export function decideNext(mode: SpeakingMode, currentPart: PartNo, turns: SessionTurn[]): { done: true } | { done: false; part: PartNo } {
  const planned = QUESTIONS_PER_PART[mode][currentPart] ?? 0;
  if (answeredInPart(turns, currentPart) < planned) return { done: false, part: currentPart };
  const parts = partsFor(mode);
  const next = parts[parts.indexOf(currentPart) + 1];
  return next ? { done: false, part: next } : { done: true };
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

/** First bank question not yet asked in this session (asked text may include a lead-in). */
export function nextBankQuestion(bank: string[], turns: SessionTurn[]): string | null {
  const asked = turns.filter((t) => t.role === "examiner").map((t) => norm(t.text));
  return bank.find((q) => !asked.some((a) => a.includes(norm(q)))) ?? null;
}

export function formatCueCard(card: CueCard): string {
  return `${card.task}\n\nYou should say:\n${card.points.map((p) => `• ${p}`).join("\n")}\n${card.ending}`;
}

export function openingQuestion(part: PartNo, topic: string, firstQuestion: string): string {
  if (part === 1) return `Let's talk about ${topic.toLowerCase()}. ${firstQuestion}`;
  if (part === 3) return `We've been talking about ${topic.toLowerCase()}. I'd like to discuss some more general questions related to this. ${firstQuestion}`;
  return firstQuestion;
}

/** Normalise a recorder MIME type ("audio/webm;codecs=opus" → "audio/webm"). */
export function baseMime(mime: string): string {
  return mime.split(";")[0]!.trim().toLowerCase();
}

export const ALLOWED_AUDIO = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"]);
export const EXT_FOR_MIME: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav" };
export const MAX_RECORDING_BYTES = 15 * 1024 * 1024;
