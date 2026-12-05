import { LANGUAGE_NAMES, languagePhase, type AtlasLanguage, type AtlasPersona, type LanguagePhase } from "@/config/atlas-personas";

const CORRECTION_POLICY: Record<AtlasPersona["corrections"], string> = {
  never_mid_flow: "Do not interrupt the flow with corrections; leave `corrections` empty unless the learner asks for feedback.",
  gentle: "Correct at most one important English mistake per turn, gently, and only when it really matters; otherwise leave `corrections` empty.",
  every: "Correct every clear English grammar or vocabulary mistake (up to two per turn) and ask the learner to repeat the corrected sentence.",
};

export function languagePlan(phase: LanguagePhase, language: AtlasLanguage): string {
  const native = LANGUAGE_NAMES[language];
  switch (phase) {
    case "warmup":
      return `LANGUAGE PLAN (warm-up): reply mainly in ${native} so the learner feels comfortable. Slip in one or two simple English words or phrases with their meaning. If the learner already speaks English, answer in simple English.`;
    case "nudge":
      return `LANGUAGE PLAN (switching to English): reply mostly in simple English; one short ${native} sentence of support is allowed. In your own style, clearly invite the learner to answer in English this time, and put a ready-to-use English starter in \`hint\`.`;
    case "english":
      return language === "en"
        ? "LANGUAGE PLAN: speak only English. Keep it simple and clear for an IELTS learner; adjust difficulty to their level."
        : `LANGUAGE PLAN (English time): reply ONLY in English. If the learner answers in ${native}, do not switch back — in your persona's style, encourage them to say it in English and give an English starter in \`hint\`. Use at most one short ${native} word of support, only if they are clearly stuck.`;
  }
}

export interface VoicePromptInput {
  persona: AtlasPersona;
  language: AtlasLanguage;
  learnerTurns: number;
  opening: boolean;
  firstName: string | null;
  learnerContext: string;
}

/** Persona + language plan appended to the base Atlas voice system prompt. */
export function personaInstructions(input: VoicePromptInput): { text: string; phase: LanguagePhase } {
  const { persona } = input;
  const phase = languagePhase(input.language, input.learnerTurns, persona.englishOnly);
  const lines = [
    `PERSONA: You are "${persona.name}" (${persona.title.en}). ${persona.style}`,
    `CORRECTIONS: ${CORRECTION_POLICY[persona.corrections]}`,
    languagePlan(phase, persona.englishOnly ? "en" : input.language),
    input.opening
      ? `OPENING: This is the very start. Greet the learner${input.firstName ? ` by first name (${input.firstName})` : ""} in your style, introduce yourself as ${persona.name} in one sentence, and ask one easy first question. transcript must be empty and corrections empty.`
      : "",
    "The `hint` is always in English.",
    `LEARNER CONTEXT (from platform records): ${input.learnerContext}`,
  ];
  return { text: lines.filter(Boolean).join("\n"), phase };
}

/** The learner's first name for a friendly greeting (letters only, capped). */
export function firstNameOf(fullName: string | null | undefined): string | null {
  const first = (fullName ?? "").trim().split(/\s+/)[0] ?? "";
  const clean = first.replace(/[^\p{L}'-]/gu, "").slice(0, 30);
  return clean.length >= 2 ? clean : null;
}

/**
 * Text that is safe and pleasant to send to text-to-speech: no Markdown
 * symbols, emoji or URLs, collapsed whitespace, capped length.
 */
export function speakableText(text: string, max = 700): string {
  const cleaned = text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`>~|[\]{}]/g, "")
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= max) return cleaned;
  const cut = cleaned.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return (end > max * 0.5 ? cut.slice(0, end + 1) : cut).trim();
}
