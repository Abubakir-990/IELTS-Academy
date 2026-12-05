"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ListPlus, Loader2, Sparkles, Star, Trash2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Input } from "@/components/ui/form-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/overlays";
import { cn } from "@/lib/utils/cn";
import type { WordCard } from "@/features/vocabulary/queries";

type Lang = "en" | "uz" | "ru";
interface Help {
  word: string;
  definition: string;
  part_of_speech: string;
  examples: string[];
  collocations: string[];
  synonyms: string[];
  translation: string;
  ielts_tip: string;
}

const STATUS_VARIANT = { new: "neutral", learning: "default", mastered: "success", difficult: "danger" } as const;

export function speakWord(word: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(word);
  u.lang = "en-GB";
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function WordBrowser({
  words,
  lists,
  listMembership,
  language,
  aiConfigured,
}: {
  words: WordCard[];
  lists: { id: string; name: string }[];
  listMembership: Record<string, string[]>;
  language: Lang;
  aiConfigured: boolean;
}) {
  const [favs, setFavs] = useState(() => new Set(words.filter((w) => w.state.isFavorite).map((w) => w.id)));
  const [membership, setMembership] = useState(listMembership);
  const [explainFor, setExplainFor] = useState<WordCard | null>(null);
  const [help, setHelp] = useState<Help | null>(null);
  const [helpLoading, setHelpLoading] = useState(false);

  const toggleFav = async (w: WordCard) => {
    const on = !favs.has(w.id);
    setFavs((s) => {
      const n = new Set(s);
      if (on) n.add(w.id);
      else n.delete(w.id);
      return n;
    });
    const res = await fetch("/api/vocabulary/favorite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vocabularyId: w.id, favorite: on }) });
    if (!res.ok) {
      toast.error("Could not update favourites.");
      setFavs((s) => {
        const n = new Set(s);
        if (on) n.delete(w.id);
        else n.add(w.id);
        return n;
      });
    }
  };

  const toggleList = async (listId: string, w: WordCard) => {
    const inList = membership[listId]?.includes(w.id) ?? false;
    const res = await fetch(`/api/vocabulary/lists/${listId}/items`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vocabularyId: w.id, add: !inList }) });
    if (!res.ok) return toast.error("Could not update the list.");
    setMembership((m) => ({ ...m, [listId]: inList ? (m[listId] ?? []).filter((id) => id !== w.id) : [...(m[listId] ?? []), w.id] }));
    toast.success(inList ? "Removed from list" : "Added to list");
  };

  const openExplain = async (w: WordCard) => {
    setExplainFor(w);
    setHelp(null);
    if (!aiConfigured) return;
    setHelpLoading(true);
    try {
      const res = await fetch("/api/vocabulary/explain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word: w.word, language }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not explain this word.");
      setHelp(json as Help);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setHelpLoading(false);
    }
  };

  if (!words.length) return <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No words match these filters.</p>;

  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {words.map((w) => {
          const translation = language === "uz" ? w.translationUz : language === "ru" ? w.translationRu : null;
          return (
            <li key={w.id} className="flex flex-col rounded-xl border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1.5 text-base font-semibold">
                    {w.word}
                    <button type="button" onClick={() => speakWord(w.word)} className="rounded p-0.5 text-muted-foreground hover:text-primary" aria-label={`Pronounce ${w.word}`}>
                      <Volume2 className="size-4" />
                    </button>
                  </p>
                  <p className="text-xs text-muted-foreground">{[w.partOfSpeech, w.ipa].filter(Boolean).join(" · ")}</p>
                </div>
                <button type="button" onClick={() => toggleFav(w)} aria-pressed={favs.has(w.id)} aria-label={favs.has(w.id) ? "Remove from favourites" : "Add to favourites"} className="rounded p-1 hover:bg-muted">
                  <Star className={cn("size-4", favs.has(w.id) ? "fill-warning text-warning" : "text-muted-foreground")} />
                </button>
              </div>
              <p className="mt-2 text-sm">{w.definition}</p>
              {w.example && <p className="mt-1.5 text-sm italic text-muted-foreground">&ldquo;{w.example}&rdquo;</p>}
              {translation && <p className="mt-1.5 text-sm"><span className="text-muted-foreground">{language.toUpperCase()}:</span> {translation}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
                <Badge variant={STATUS_VARIANT[w.state.status]} className="capitalize">{w.state.status}</Badge>
                <Badge variant="outline">{w.level}</Badge>
                <span className="flex-1" />
                {lists.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-sm" variant="ghost" aria-label="Add to a list"><ListPlus /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Your lists</DropdownMenuLabel>
                      {lists.map((l) => (
                        <DropdownMenuItem key={l.id} onSelect={() => void toggleList(l.id, w)}>
                          <span className={cn("mr-2 inline-block size-2 rounded-full", membership[l.id]?.includes(w.id) ? "bg-primary" : "bg-muted-foreground/30")} />
                          {l.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <Button size="sm" variant="ghost" onClick={() => openExplain(w)}><Sparkles /> Explain</Button>
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!explainFor} onOpenChange={(o) => !o && setExplainFor(null)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>{explainFor?.word}</DialogTitle>
          <DialogDescription>{explainFor?.definition}</DialogDescription>
          {explainFor && (
            <div className="space-y-3 text-sm">
              {explainFor.synonyms.length > 0 && <p><span className="font-medium">Synonyms:</span> {explainFor.synonyms.join(", ")}</p>}
              <p><span className="font-medium">Uzbek:</span> {explainFor.translationUz ?? "—"} · <span className="font-medium">Russian:</span> {explainFor.translationRu ?? "—"}</p>
              {!aiConfigured && <p className="text-muted-foreground">The AI vocabulary assistant isn&apos;t configured on this server.</p>}
              {helpLoading && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Asking the vocabulary assistant…</p>}
              {help && (
                <div className="space-y-2 rounded-lg bg-muted/60 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">AI assistant</p>
                  <ul className="list-disc space-y-1 pl-5">{help.examples.map((e, i) => <li key={i}>{e}</li>)}</ul>
                  {help.collocations.length > 0 && <p><span className="font-medium">Collocations:</span> {help.collocations.join(", ")}</p>}
                  {help.translation && <p><span className="font-medium">Translation:</span> {help.translation}</p>}
                  <p><span className="font-medium">IELTS tip:</span> {help.ielts_tip}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ListManager({ lists, activeList }: { lists: { id: string; name: string; count: number }[]; activeList: string | null }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    const res = await fetch("/api/vocabulary/lists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.error(json.error ?? "Could not create the list.");
    setName("");
    router.refresh();
  };
  const remove = async (id: string, listName: string) => {
    if (!window.confirm(`Delete the list "${listName}"? The words stay in your vocabulary.`)) return;
    const res = await fetch(`/api/vocabulary/lists/${id}`, { method: "DELETE" });
    if (!res.ok) return toast.error("Could not delete the list.");
    router.push("/dashboard/vocabulary");
    router.refresh();
  };
  return (
    <div className="space-y-3">
      <ul className="space-y-1">
        {lists.map((l) => (
          <li key={l.id} className={cn("group flex items-center justify-between rounded-lg px-2 py-1.5 text-sm", activeList === l.id ? "bg-primary-soft" : "hover:bg-muted")}>
            <a href={`/dashboard/vocabulary?list=${l.id}`} className="flex-1 truncate">{l.name} <span className="text-xs text-muted-foreground">({l.count})</span></a>
            <button type="button" onClick={() => remove(l.id, l.name)} className="rounded p-1 text-muted-foreground opacity-0 hover:text-danger group-hover:opacity-100 focus:opacity-100" aria-label={`Delete ${l.name}`}>
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New list name" maxLength={60} aria-label="New list name" className="h-9" />
        <Button type="submit" size="sm" loading={busy} disabled={!name.trim()}>Add</Button>
      </form>
    </div>
  );
}
