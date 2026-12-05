import "server-only";
import { createClient } from "@/lib/supabase/server";

export const VOCAB_TOPICS = ["education", "environment", "technology", "business", "health", "science", "society", "culture", "travel", "academic"] as const;
export type VocabTopic = (typeof VOCAB_TOPICS)[number];

export interface WordCard {
  id: string;
  word: string;
  partOfSpeech: string | null;
  definition: string;
  example: string | null;
  synonyms: string[];
  topic: string;
  level: string;
  ipa: string | null;
  translationUz: string | null;
  translationRu: string | null;
  state: {
    status: "new" | "learning" | "mastered" | "difficult";
    isFavorite: boolean;
    easeFactor: number;
    intervalDays: number;
    repetitions: number;
    lapses: number;
    dueAt: string | null;
  };
}

type VocabRow = {
  id: string;
  word: string;
  part_of_speech: string | null;
  definition: string;
  example: string | null;
  synonyms: string[];
  topic: string;
  level: string;
  ipa: string | null;
  translation_uz: string | null;
  translation_ru: string | null;
};
type StateRow = {
  vocabulary_id: string;
  status: WordCard["state"]["status"];
  is_favorite: boolean;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  lapses: number;
  due_at: string;
};

export const VOCAB_COLS = "id, word, part_of_speech, definition, example, synonyms, topic, level, ipa, translation_uz, translation_ru";
const STATE_COLS = "vocabulary_id, status, is_favorite, ease_factor, interval_days, repetitions, lapses, due_at";

export function toCard(v: VocabRow, s?: StateRow): WordCard {
  return {
    id: v.id,
    word: v.word,
    partOfSpeech: v.part_of_speech,
    definition: v.definition,
    example: v.example,
    synonyms: v.synonyms ?? [],
    topic: v.topic,
    level: v.level,
    ipa: v.ipa,
    translationUz: v.translation_uz,
    translationRu: v.translation_ru,
    state: {
      status: s?.status ?? "new",
      isFavorite: s?.is_favorite ?? false,
      easeFactor: Number(s?.ease_factor ?? 2.5),
      intervalDays: s?.interval_days ?? 0,
      repetitions: s?.repetitions ?? 0,
      lapses: s?.lapses ?? 0,
      dueAt: s?.due_at ?? null,
    },
  };
}

export async function getUserStates(userId: string): Promise<Map<string, StateRow>> {
  const supabase = await createClient();
  const { data } = await supabase.from("user_vocabulary").select(STATE_COLS).eq("user_id", userId);
  return new Map(((data ?? []) as StateRow[]).map((r) => [r.vocabulary_id, r]));
}

export type DeckMode = "due" | "new" | "favorites" | "difficult" | "list";

/** Cards for a review session. "Studied" means the word has been reviewed at least once. */
export async function getDeck(userId: string, opts: { mode: DeckMode; topic?: string | null; listId?: string | null; limit?: number }): Promise<WordCard[]> {
  const supabase = await createClient();
  const limit = opts.limit ?? 20;
  const states = await getUserStates(userId);
  let query = supabase.from("vocabulary").select(VOCAB_COLS).eq("status", "published");
  if (opts.topic) query = query.eq("topic", opts.topic);
  if (opts.mode === "list" && opts.listId) {
    const { data: items } = await supabase.from("word_list_items").select("vocabulary_id").eq("list_id", opts.listId);
    const ids = (items ?? []).map((i) => i.vocabulary_id as string);
    if (!ids.length) return [];
    query = query.in("id", ids);
  }
  const { data } = await query.order("word");
  const all = ((data ?? []) as VocabRow[]).map((v) => toCard(v, states.get(v.id)));
  const now = Date.now();
  const studied = (c: WordCard) => c.state.repetitions > 0 || c.state.lapses > 0;
  let deck: WordCard[];
  switch (opts.mode) {
    case "due":
      deck = all.filter((c) => studied(c) && c.state.dueAt && new Date(c.state.dueAt).getTime() <= now).sort((a, b) => new Date(a.state.dueAt!).getTime() - new Date(b.state.dueAt!).getTime());
      break;
    case "new":
      deck = all.filter((c) => !studied(c));
      break;
    case "favorites":
      deck = all.filter((c) => c.state.isFavorite);
      break;
    case "difficult":
      deck = all.filter((c) => c.state.status === "difficult" || c.state.lapses >= 2);
      break;
    default:
      deck = all;
  }
  return deck.slice(0, limit);
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Status counts and number of cards due now. */
export function summarize(cards: WordCard[], now = Date.now()) {
  const studied = cards.filter((c) => c.state.repetitions > 0 || c.state.lapses > 0);
  return {
    due: studied.filter((c) => c.state.dueAt && new Date(c.state.dueAt).getTime() <= now).length,
    new: cards.length - studied.length,
    learning: cards.filter((c) => c.state.status === "learning").length,
    mastered: cards.filter((c) => c.state.status === "mastered").length,
    difficult: cards.filter((c) => c.state.status === "difficult").length,
  };
}
