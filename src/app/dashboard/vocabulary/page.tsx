import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Brain, Layers, ListChecks, Search, Star } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/server-env";
import { VOCAB_COLS, VOCAB_TOPICS, getUserStates, summarize, toCard } from "@/features/vocabulary/queries";
import { ListManager, WordBrowser } from "@/components/vocabulary/word-browser";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/form-controls";

export const metadata: Metadata = { title: "Vocabulary" };

const STATUS_FILTERS = ["all", "new", "learning", "mastered", "difficult", "favorites"] as const;

export default async function VocabularyPage({ searchParams }: PageProps<"/dashboard/vocabulary">) {
  const viewer = await requireOnboardedViewer();
  const sp = await searchParams;
  const topic = typeof sp.topic === "string" && (VOCAB_TOPICS as readonly string[]).includes(sp.topic) ? sp.topic : null;
  const status = typeof sp.status === "string" && (STATUS_FILTERS as readonly string[]).includes(sp.status) ? sp.status : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const listId = typeof sp.list === "string" && z.string().uuid().safeParse(sp.list).success ? sp.list : null;

  const supabase = await createClient();
  const [{ data: vocab }, states, { data: lists }, { data: items }, { data: prefs }] = await Promise.all([
    supabase.from("vocabulary").select(VOCAB_COLS).eq("status", "published").order("word"),
    getUserStates(viewer.user.id),
    supabase.from("word_lists").select("id, name").eq("user_id", viewer.user.id).order("created_at"),
    supabase.from("word_list_items").select("list_id, vocabulary_id"),
    supabase.from("user_preferences").select("tutor_language").eq("user_id", viewer.user.id).maybeSingle(),
  ]);
  const all = (vocab ?? []).map((v) => toCard(v, states.get(v.id)));
  const membership: Record<string, string[]> = {};
  for (const it of items ?? []) (membership[it.list_id] ??= []).push(it.vocabulary_id);

  const { due, ...counts } = summarize(all);

  const needle = q.toLowerCase();
  const filtered = all.filter((c) => {
    if (topic && c.topic !== topic) return false;
    if (listId && !membership[listId]?.includes(c.id)) return false;
    if (status === "favorites" && !c.state.isFavorite) return false;
    if (status === "new" && (c.state.repetitions > 0 || c.state.lapses > 0)) return false;
    if (["learning", "mastered", "difficult"].includes(status) && c.state.status !== status) return false;
    if (needle && !`${c.word} ${c.definition} ${c.synonyms.join(" ")}`.toLowerCase().includes(needle)) return false;
    return true;
  });
  const qs = (extra: Record<string, string>) => new URLSearchParams({ ...(topic ? { topic } : {}), ...extra }).toString();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vocabulary"
        title="Vocabulary lab"
        description="Topic word sets for IELTS with spaced-repetition flashcards, quizzes, favourites and your own lists."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex flex-col p-5">
          <p className="text-sm text-muted-foreground">Due for review</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{due}</p>
          <Button asChild size="sm" className="mt-3 w-fit">
            <Link href={`/dashboard/vocabulary/review?${qs({ mode: "due" })}`}><Layers /> Review now</Link>
          </Button>
        </Card>
        <Card className="flex flex-col p-5">
          <p className="text-sm text-muted-foreground">New words</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{counts.new}</p>
          <Button asChild size="sm" variant="secondary" className="mt-3 w-fit">
            <Link href={`/dashboard/vocabulary/review?${qs({ mode: "new" })}`}><Brain /> Learn new</Link>
          </Button>
        </Card>
        <Card className="flex flex-col p-5">
          <p className="text-sm text-muted-foreground">Learning · Mastered</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{counts.learning} · {counts.mastered}</p>
          <Button asChild size="sm" variant="secondary" className="mt-3 w-fit">
            <Link href={`/dashboard/vocabulary/quiz?${qs({})}`}><ListChecks /> Take a quiz</Link>
          </Button>
        </Card>
        <Card className="flex flex-col p-5">
          <p className="text-sm text-muted-foreground">Difficult</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{counts.difficult}</p>
          <Button asChild size="sm" variant="secondary" className="mt-3 w-fit">
            <Link href={`/dashboard/vocabulary/review?${qs({ mode: "difficult" })}`}><Star /> Practise difficult</Link>
          </Button>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="space-y-4">
          <form className="flex flex-wrap gap-2" action="/dashboard/vocabulary">
            <div className="relative min-w-48 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input name="q" defaultValue={q} placeholder="Search words, definitions, synonyms" className="pl-9" aria-label="Search vocabulary" />
            </div>
            <NativeSelect name="topic" defaultValue={topic ?? ""} aria-label="Topic" className="w-auto capitalize">
              <option value="">All topics</option>
              {VOCAB_TOPICS.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
            </NativeSelect>
            <NativeSelect name="status" defaultValue={status} aria-label="Status" className="w-auto">
              {STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "Any status" : s === "favorites" ? "Favourites" : s[0]!.toUpperCase() + s.slice(1)}</option>)}
            </NativeSelect>
            {listId && <input type="hidden" name="list" value={listId} />}
            <Button type="submit" variant="secondary">Filter</Button>
          </form>
          <p className="text-sm text-muted-foreground">{filtered.length} word{filtered.length === 1 ? "" : "s"}{listId && lists?.find((l) => l.id === listId) ? ` in "${lists.find((l) => l.id === listId)!.name}"` : ""}</p>
          <WordBrowser
            words={filtered}
            lists={lists ?? []}
            listMembership={membership}
            language={(prefs?.tutor_language ?? "en") as "en" | "uz" | "ru"}
            aiConfigured={isAiConfigured()}
          />
        </div>
        <aside className="space-y-3">
          <Card className="p-4">
            <h2 className="mb-2 text-sm font-semibold">My lists</h2>
            <ListManager lists={(lists ?? []).map((l) => ({ ...l, count: membership[l.id]?.length ?? 0 }))} activeList={listId} />
            {listId && (
              <Button asChild size="sm" variant="soft" className="mt-3 w-full">
                <Link href={`/dashboard/vocabulary/review?mode=list&list=${listId}`}>Review this list</Link>
              </Button>
            )}
          </Card>
          <Card className="p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">How reviews work</p>
            <p className="mt-1">Rate each card honestly. Words you find easy come back after longer gaps; words you miss come back soon. A word counts as mastered once its review gap reaches three weeks.</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
