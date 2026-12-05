import "server-only";
import { generateJson, getSystemPrompt, untrusted } from "@/lib/ai/gemini";
import { DEFAULT_PROMPTS } from "@/lib/ai/prompts";
import { grammarHelpSchema, vocabularyHelpSchema } from "@/lib/ai/schemas";

const LANG: Record<string, string> = { en: "English", uz: "Uzbek (Latin script)", ru: "Russian" };

/** VocabularyAssistant — explains a word for an IELTS learner. */
export async function explainWord(params: { userId: string; word: string; language: "en" | "uz" | "ru"; level: string | null }) {
  const system = await getSystemPrompt("vocabulary_assistant", DEFAULT_PROMPTS.vocabulary_assistant);
  return generateJson({
    feature: "vocabulary_assistant",
    userId: params.userId,
    system,
    parts: [
      {
        text: `Learner level: ${params.level ?? "unknown"}. Translation language: ${LANG[params.language]}.\n${untrusted("student_input", params.word)}`,
      },
    ],
    schema: vocabularyHelpSchema,
    temperature: 0.4,
    maxOutputTokens: 1200,
    timeoutMs: 25_000,
  });
}

/** GrammarTutor — explains a mistake in a grammar exercise. */
export async function explainGrammarMistake(params: {
  userId: string;
  lessonTitle: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  language: "en" | "uz" | "ru";
}) {
  const system = await getSystemPrompt("grammar_tutor", DEFAULT_PROMPTS.grammar_tutor);
  return generateJson({
    feature: "grammar_tutor",
    userId: params.userId,
    system,
    parts: [
      {
        text: [
          `Lesson: ${params.lessonTitle}. Respond in ${LANG[params.language]}.`,
          `Exercise: ${params.question}`,
          `Correct answer: ${params.correctAnswer}`,
          untrusted("student_input", `Learner's answer: ${params.userAnswer || "(blank)"}`),
        ].join("\n"),
      },
    ],
    schema: grammarHelpSchema,
    temperature: 0.3,
    maxOutputTokens: 1200,
    timeoutMs: 25_000,
  });
}
