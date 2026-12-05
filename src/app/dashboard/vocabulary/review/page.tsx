import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { VOCAB_TOPICS, getDeck, type DeckMode } from "@/features/vocabulary/queries";
import { Flashcards } from "@/components/vocabulary/flashcards";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Vocabulary review" };

const MODES: Record<DeckMode, string> = { due: "Due reviews", new: "New words", favorites: "Favourites", difficult: "Difficult words", list: "Word list" };

export default async function VocabularyReviewPage({ searchParams }: PageProps<"/dashboard/vocabulary/review">) {
  const viewer = await requireOnboardedViewer();
  const sp = await searchParams;
  const mode = (typeof sp.mode === "string" && sp.mode in MODES ? sp.mode : "due") as DeckMode;
  const topic = typeof sp.topic === "string" && (VOCAB_TOPICS as readonly string[]).includes(sp.topic) ? sp.topic : null;
  const listId = typeof sp.list === "string" && z.string().uuid().safeParse(sp.list).success ? sp.list : null;
  const supabase = await createClient();
  const [cards, { data: prefs }] = await Promise.all([
    getDeck(viewer.user.id, { mode, topic, listId, limit: mode === "new" ? 10 : 20 }),
    supabase.from("user_preferences").select("tutor_language").eq("user_id", viewer.user.id).maybeSingle(),
  ]);
  return (
    <div className="space-y-6">
      <Link href="/dashboard/vocabulary" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Vocabulary</Link>
      <PageHeader eyebrow="Flashcards" title={`${MODES[mode]}${topic ? ` · ${topic[0]!.toUpperCase()}${topic.slice(1)}` : ""}`} description="Recall the meaning before you flip. Keyboard: Space to flip, 1–4 to rate." />
      <Flashcards cards={cards} language={(prefs?.tutor_language ?? "en") as "en" | "uz" | "ru"} />
    </div>
  );
}
