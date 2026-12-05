export const CONTENT_KINDS = {
  writing: { label: "Writing prompts", table: "writing_prompts", singular: "prompt" },
  speaking: { label: "Speaking topics", table: "speaking_topics", singular: "topic" },
  vocabulary: { label: "Vocabulary", table: "vocabulary", singular: "word" },
  grammar: { label: "Grammar lessons", table: "grammar_lessons", singular: "lesson" },
} as const;
export type ContentKind = keyof typeof CONTENT_KINDS;
export function isContentKind(k: string): k is ContentKind {
  return k in CONTENT_KINDS;
}
