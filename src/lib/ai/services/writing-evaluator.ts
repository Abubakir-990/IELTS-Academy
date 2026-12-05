import "server-only";
import { generateJson, getSystemPrompt, untrusted } from "@/lib/ai/gemini";
import { DEFAULT_PROMPTS } from "@/lib/ai/prompts";
import { writingEvaluationSchema, type WritingEvaluation } from "@/lib/ai/schemas";
import { normalizeBand, roundToHalfBand } from "@/lib/scoring/band";
import type { WritingVisual } from "@/types/domain";

export interface WritingTask {
  examTrack: "academic" | "general";
  taskNumber: 1 | 2;
  taskType: string;
  prompt: string;
  visual: WritingVisual | null;
  minWords: number;
}

export interface WritingResult {
  overall: number;
  bands: { task_response: number; coherence_cohesion: number; lexical_resource: number; grammatical_range: number };
  evaluation: WritingEvaluation;
}

/** WritingEvaluator — scores an IELTS Writing response with criterion-level feedback. */
export async function evaluateWriting(params: {
  userId: string;
  task: WritingTask;
  response: string;
  wordCount: number;
  detailed: boolean;
}): Promise<WritingResult> {
  const { task } = params;
  const system = await getSystemPrompt("writing_evaluator", DEFAULT_PROMPTS.writing_evaluator);
  const taskLabel = `IELTS ${task.examTrack === "academic" ? "Academic" : "General Training"} Writing Task ${task.taskNumber} (${task.taskType.replace(/_/g, " ")})`;
  const context = [
    `Task: ${taskLabel}. Minimum words: ${task.minWords}. Candidate word count: ${params.wordCount}.`,
    params.wordCount < task.minWords ? `The response is UNDER the minimum length by ${task.minWords - params.wordCount} words.` : "",
    params.detailed
      ? "Provide thorough feedback: up to 20 corrections and full vocabulary suggestions."
      : "Provide concise feedback: up to 8 of the most important corrections.",
    untrusted("task_prompt", task.prompt),
    task.visual ? untrusted("task_prompt", `Data shown in the visual (JSON):\n${JSON.stringify(task.visual)}`) : "",
    untrusted("student_essay", params.response),
  ]
    .filter(Boolean)
    .join("\n\n");

  const evaluation = await generateJson({
    feature: "writing_evaluation",
    userId: params.userId,
    system,
    parts: [{ text: context }],
    schema: writingEvaluationSchema,
    temperature: 0.2,
    timeoutMs: 90_000,
  });

  const bands = {
    task_response: normalizeBand(evaluation.criteria.task_response.band),
    coherence_cohesion: normalizeBand(evaluation.criteria.coherence_cohesion.band),
    lexical_resource: normalizeBand(evaluation.criteria.lexical_resource.band),
    grammatical_range: normalizeBand(evaluation.criteria.grammatical_range.band),
  };
  // Hard rule: an empty or extremely short answer cannot score above band 2.
  if (params.wordCount < 20) {
    for (const k of Object.keys(bands) as (keyof typeof bands)[]) bands[k] = Math.min(bands[k], 2);
  }
  const overall = roundToHalfBand((bands.task_response + bands.coherence_cohesion + bands.lexical_resource + bands.grammatical_range) / 4);
  return { overall, bands, evaluation };
}
