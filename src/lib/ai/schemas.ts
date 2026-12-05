import { z } from "zod";

/** A band the model returns; normalised to a valid half band after parsing. */
export const bandValue = z.number().min(0).max(9);

const criterion = z.object({
  band: bandValue,
  comment: z.string().min(1).max(1500),
});

export const correctionSchema = z.object({
  original: z.string().min(1).max(600),
  suggestion: z.string().min(1).max(600),
  explanation: z.string().min(1).max(600),
  type: z.enum(["grammar", "vocabulary", "spelling", "punctuation", "coherence", "style"]),
});

export const writingEvaluationSchema = z.object({
  criteria: z.object({
    task_response: criterion,
    coherence_cohesion: criterion,
    lexical_resource: criterion,
    grammatical_range: criterion,
  }),
  summary: z.string().min(1).max(1500),
  strengths: z.array(z.string().max(400)).max(6),
  improvements: z.array(z.string().max(400)).max(8),
  task_coverage: z.object({
    covered: z.array(z.string().max(300)).max(10),
    missing: z.array(z.string().max(300)).max(10),
  }),
  corrections: z.array(correctionSchema).max(25),
  vocabulary_suggestions: z
    .array(z.object({ original: z.string().max(120), alternatives: z.array(z.string().max(80)).max(5), explanation: z.string().max(400) }))
    .max(12),
  repetition: z.array(z.object({ word: z.string().max(60), count: z.number().int().min(2).max(200), alternatives: z.array(z.string().max(60)).max(5) })).max(10),
  coherence_issues: z.array(z.string().max(400)).max(8),
  improved_version: z.string().min(20).max(12000),
});
export type WritingEvaluation = z.infer<typeof writingEvaluationSchema>;

export const speakingEvaluationSchema = z.object({
  criteria: z.object({
    fluency_coherence: criterion,
    lexical_resource: criterion,
    grammatical_range: criterion,
    pronunciation: criterion,
  }),
  summary: z.string().min(1).max(1500),
  strengths: z.array(z.string().max(400)).max(6),
  improvements: z.array(z.string().max(400)).max(8),
  filler_words: z.array(z.object({ word: z.string().max(40), count: z.number().int().min(1).max(500) })).max(15),
  pauses: z.string().max(800),
  repetition: z.array(z.object({ word: z.string().max(60), count: z.number().int().min(2).max(200) })).max(10),
  grammar_mistakes: z.array(z.object({ original: z.string().max(400), correction: z.string().max(400), explanation: z.string().max(400) })).max(15),
  vocabulary_feedback: z.array(z.object({ original: z.string().max(120), better: z.string().max(200), explanation: z.string().max(400) })).max(12),
  pronunciation_observations: z.array(z.string().max(400)).max(8),
  limitations: z.string().max(800),
});
export type SpeakingEvaluation = z.infer<typeof speakingEvaluationSchema>;

export const transcriptionSchema = z.object({
  transcript: z.string().max(10000),
  audible: z.boolean(),
  filler_words: z.array(z.string().max(30)).max(50),
  long_pauses: z.number().int().min(0).max(200),
});

export const examinerSchema = z.object({
  question: z.string().min(3).max(400),
});

export const coachNoteSchema = z.object({
  note: z.string().min(20).max(1200),
});

export const vocabularyHelpSchema = z.object({
  word: z.string().max(80),
  definition: z.string().max(600),
  part_of_speech: z.string().max(40),
  examples: z.array(z.string().max(300)).min(1).max(4),
  collocations: z.array(z.string().max(80)).max(6),
  synonyms: z.array(z.string().max(60)).max(6),
  translation: z.string().max(200),
  ielts_tip: z.string().max(500),
});
export type VocabularyHelp = z.infer<typeof vocabularyHelpSchema>;

export const grammarHelpSchema = z.object({
  explanation: z.string().max(1500),
  rule: z.string().max(600),
  examples: z.array(z.string().max(300)).max(4),
});
export type GrammarHelp = z.infer<typeof grammarHelpSchema>;
