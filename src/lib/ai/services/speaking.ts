import "server-only";
import type { Part } from "@google/genai";
import { generateJson, getSystemPrompt, untrusted } from "@/lib/ai/gemini";
import { DEFAULT_PROMPTS } from "@/lib/ai/prompts";
import { examinerSchema, speakingEvaluationSchema, transcriptionSchema, type SpeakingEvaluation } from "@/lib/ai/schemas";
import { normalizeBand, roundToHalfBand } from "@/lib/scoring/band";

export interface Turn {
  part: 1 | 2 | 3;
  role: "examiner" | "candidate";
  text: string;
}

/** SpeakingExaminer — generates the next natural examiner question. */
export async function nextExaminerQuestion(params: {
  userId: string;
  part: 1 | 3;
  topic: string;
  part2Topic?: string;
  turns: Turn[];
  suggested: string[];
}): Promise<string> {
  const system = await getSystemPrompt("speaking_examiner", DEFAULT_PROMPTS.speaking_examiner);
  const history = params.turns
    .slice(-10)
    .map((t) => `${t.role === "examiner" ? "Examiner" : "Candidate"} (Part ${t.part}): ${t.text}`)
    .join("\n");
  const asked = params.turns.filter((t) => t.role === "examiner").map((t) => t.text);
  const context = [
    `Current part: ${params.part}. Topic: ${params.topic}.${params.part2Topic ? ` Part 2 topic was: ${params.part2Topic}.` : ""}`,
    `Bank questions you may use or adapt (prefer ones not yet asked): ${params.suggested.join(" | ")}`,
    `Questions already asked (do not repeat): ${asked.join(" | ") || "none"}`,
    untrusted("transcript", history || "(no answers yet)"),
    "Return the next question only.",
  ].join("\n\n");
  const res = await generateJson({
    feature: "speaking_examiner",
    userId: params.userId,
    system,
    parts: [{ text: context }],
    schema: examinerSchema,
    temperature: 0.7,
    maxOutputTokens: 300,
    timeoutMs: 20_000,
    retries: 1,
  });
  return res.question.trim();
}

/** Transcribes one recording using Gemini audio understanding. */
export async function transcribeRecording(params: { userId: string; audioBase64: string; mimeType: string; question: string }) {
  return generateJson({
    feature: "speaking_transcription",
    userId: params.userId,
    system:
      "You transcribe IELTS speaking practice answers verbatim. Keep filler words (um, uh, er, like, you know), false starts and repetitions exactly as spoken. Do not correct grammar. Mark unintelligible segments as [inaudible]. Count pauses longer than about 2 seconds. If there is no speech, set audible=false and transcript to an empty string.",
    parts: [
      { text: `The candidate was answering: "${params.question.slice(0, 300)}". Transcribe the audio.` },
      { inlineData: { data: params.audioBase64, mimeType: params.mimeType } },
    ],
    schema: transcriptionSchema,
    temperature: 0,
    timeoutMs: 60_000,
  });
}

export interface SpeakingRecordingInput {
  part: 1 | 2 | 3;
  question: string;
  transcript: string;
  durationSeconds: number | null;
  audio?: { base64: string; mimeType: string };
}

export interface SpeakingResult {
  overall: number;
  bands: { fluency_coherence: number; lexical_resource: number; grammatical_range: number; pronunciation: number };
  evaluation: SpeakingEvaluation;
  audioAnalysed: boolean;
}

/** SpeakingEvaluator — assesses the full session from transcripts (+ audio where available). */
export async function evaluateSpeaking(params: {
  userId: string;
  recordings: SpeakingRecordingInput[];
  detailed: boolean;
  /** Set when the learner practised a single part rather than the full test. */
  singlePart?: 1 | 2 | 3;
}): Promise<SpeakingResult> {
  const system = await getSystemPrompt("speaking_evaluator", DEFAULT_PROMPTS.speaking_evaluator);
  const audioIncluded = params.recordings.filter((r) => r.audio).length;
  const transcript = params.recordings
    .map((r, i) => `#${i + 1} Part ${r.part} — Q: ${r.question}\nDuration: ${r.durationSeconds ?? "unknown"}s\nA: ${r.transcript || "(no speech detected)"}`)
    .join("\n\n");
  const parts: Part[] = [
    {
      text: [
        `Audio clips attached: ${audioIncluded} of ${params.recordings.length} answers (in order, matching the numbered answers that have audio).`,
        audioIncluded === 0 ? "No audio is available: pronunciation can only be inferred from transcription quality — state this limitation." : "",
        params.detailed ? "Give detailed feedback." : "Keep feedback concise.",
        params.singlePart
          ? `This was a single-part practice (Part ${params.singlePart} only). Estimate bands from this part alone, judge it against what that part demands (Part 1: short natural answers; Part 2: a sustained, organised long turn; Part 3: developed, abstract discussion), and state in "limitations" that a one-part estimate is less reliable than a full test.`
          : "",
        untrusted("transcript", transcript),
      ]
        .filter(Boolean)
        .join("\n\n"),
    },
  ];
  for (const r of params.recordings) if (r.audio) parts.push({ inlineData: { data: r.audio.base64, mimeType: r.audio.mimeType } });

  const evaluation = await generateJson({
    feature: "speaking_evaluation",
    userId: params.userId,
    system,
    parts,
    schema: speakingEvaluationSchema,
    temperature: 0.2,
    timeoutMs: 120_000,
  });
  const bands = {
    fluency_coherence: normalizeBand(evaluation.criteria.fluency_coherence.band),
    lexical_resource: normalizeBand(evaluation.criteria.lexical_resource.band),
    grammatical_range: normalizeBand(evaluation.criteria.grammatical_range.band),
    pronunciation: normalizeBand(evaluation.criteria.pronunciation.band),
  };
  const overall = roundToHalfBand((bands.fluency_coherence + bands.lexical_resource + bands.grammatical_range + bands.pronunciation) / 4);
  return { overall, bands, evaluation, audioAnalysed: audioIncluded > 0 };
}
