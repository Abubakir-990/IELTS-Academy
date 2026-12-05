"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, RotateCw, Volume2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd, ProgressBar } from "@/components/ui/misc";
import { previewIntervals, type Grade } from "@/features/vocabulary/srs";
import { speakWord } from "@/components/vocabulary/word-browser";
import { cn } from "@/lib/utils/cn";
import type { WordCard } from "@/features/vocabulary/queries";

type Lang = "en" | "uz" | "ru";

async function postReview(vocabularyId: string, grade: Grade) {
  const res = await fetch("/api/vocabulary/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vocabularyId, grade }) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Could not save the review.");
}

async function finish(startedAt: string): Promise<{ reviewed: number; xp: number } | null> {
  const res = await fetch("/api/vocabulary/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ startedAt }) });
  return res.ok ? res.json() : null;
}

function Summary({ reviewed, xp, again }: { reviewed: number; xp: number | null; again: number }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
      <CheckCircle2 className="mx-auto size-10 text-success" />
      <h2 className="mt-3 text-xl font-semibold">Session complete</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        You reviewed {reviewed} card{reviewed === 1 ? "" : "s"}{again ? `, and ${again} will come back soon for another try` : ""}.
        {xp !== null && xp > 0 ? ` +${xp} XP.` : ""}
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Button asChild variant="secondary"><Link href="/dashboard/vocabulary">Back to vocabulary</Link></Button>
        <Button asChild><Link href="/dashboard/vocabulary/review?mode=due">Review due cards</Link></Button>
      </div>
    </div>
  );
}

export function Flashcards({ cards, language }: { cards: WordCard[]; language: Lang }) {
  const [queue, setQueue] = useState(cards);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);
  const [again, setAgain] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ xp: number } | null>(null);
  const [finished, setFinished] = useState(cards.length === 0);
  const [startedAt] = useState(() => new Date().toISOString());
  const requeued = useRef(new Set<string>());
  const card = queue[0];
  const previews = useMemo(() => (card ? previewIntervals(card.state) : null), [card]);

  const grade = async (g: Grade) => {
    if (!card || busy) return;
    setBusy(true);
    try {
      await postReview(card.id, g);
      setDone((d) => d + 1);
      // Missed cards come back once at the end of this session.
      if (g === "again" && !requeued.current.has(card.id)) {
        requeued.current.add(card.id);
        setAgain((a) => a + 1);
        setQueue((q) => [...q.slice(1), { ...card, state: { ...card.state, repetitions: 0, intervalDays: 0, lapses: card.state.lapses + 1 } }]);
      } else {
        const rest = queue.slice(1);
        setQueue(rest);
        if (rest.length === 0) {
          setFinished(true);
          const r = await finish(startedAt);
          setResult(r ? { xp: r.xp } : { xp: 0 });
        }
      }
      setFlipped(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
      if (!flipped) return;
      const map: Record<string, Grade> = { "1": "again", "2": "hard", "3": "good", "4": "easy" };
      if (map[e.key]) void grade(map[e.key]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (finished) {
    if (cards.length === 0) {
      return (
        <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="font-medium">Nothing to review here right now.</p>
          <p className="mt-1 text-sm text-muted-foreground">Learn some new words or come back when cards are due.</p>
          <Button asChild className="mt-4"><Link href="/dashboard/vocabulary/review?mode=new">Learn new words</Link></Button>
        </div>
      );
    }
    return <Summary reviewed={done} xp={result?.xp ?? null} again={again} />;
  }
  if (!card) return null;
  const translation = language === "uz" ? card.translationUz : language === "ru" ? card.translationRu : null;
  const total = cards.length + again;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <ProgressBar value={(done / Math.max(total, 1)) * 100} className="flex-1" />
        <span className="tabular-nums">{done}/{total}</span>
      </div>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="flex min-h-72 w-full flex-col items-center justify-center rounded-2xl border border-border bg-surface p-8 text-center shadow-sm transition-colors hover:border-primary/40"
        aria-label={flipped ? "Hide answer" : "Show answer"}
      >
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{card.topic} · {card.level}</p>
        <p className="mt-2 text-3xl font-semibold">{card.word}</p>
        <p className="mt-1 text-sm text-muted-foreground">{[card.partOfSpeech, card.ipa].filter(Boolean).join(" · ")}</p>
        {flipped ? (
          <div className="mt-6 space-y-2 text-[15px]">
            <p>{card.definition}</p>
            {card.example && <p className="italic text-muted-foreground">&ldquo;{card.example}&rdquo;</p>}
            {card.synonyms.length > 0 && <p className="text-sm text-muted-foreground">Synonyms: {card.synonyms.join(", ")}</p>}
            {translation && <p className="text-sm">{translation}</p>}
          </div>
        ) : (
          <p className="mt-6 flex items-center gap-1.5 text-sm text-muted-foreground"><RotateCw className="size-4" /> Recall the meaning, then tap to reveal <Kbd>Space</Kbd></p>
        )}
      </button>
      <div className="flex justify-center">
        <Button variant="ghost" size="sm" onClick={() => speakWord(card.word)}><Volume2 /> Hear it</Button>
      </div>
      {flipped && previews && (
        <div className="grid grid-cols-4 gap-2">
          {(["again", "hard", "good", "easy"] as Grade[]).map((g, i) => (
            <Button
              key={g}
              variant={g === "again" ? "danger" : g === "good" ? "default" : "secondary"}
              onClick={() => grade(g)}
              disabled={busy}
              className={cn("h-auto flex-col py-2", g === "easy" && "border-success/50")}
            >
              <span className="capitalize">{g}</span>
              <span className="text-[11px] font-normal opacity-80">{previews[g]} · {i + 1}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

interface QuizQuestion {
  card: WordCard;
  options: string[];
}

/** Definition → word multiple choice. Each answer updates spaced repetition (correct = good, wrong = again). */
export function VocabQuiz({ cards, pool }: { cards: WordCard[]; pool: string[] }) {
  const [startedAt] = useState(() => new Date().toISOString());
  const [questions] = useState<QuizQuestion[]>(() =>
    cards.map((card) => {
      const distractors = pool.filter((w) => w !== card.word).sort(() => Math.random() - 0.5).slice(0, 3);
      return { card, options: [...distractors, card.word].sort(() => Math.random() - 0.5) };
    }),
  );
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [xp, setXp] = useState<number | null>(null);
  const q = questions[i];

  const choose = async (opt: string) => {
    if (!q || picked) return;
    setPicked(opt);
    const correct = opt === q.card.word;
    if (correct) setScore((s) => s + 1);
    try {
      await postReview(q.card.id, correct ? "good" : "again");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const next = async () => {
    setPicked(null);
    if (i + 1 >= questions.length) {
      setI(questions.length);
      const r = await finish(startedAt);
      setXp(r?.xp ?? 0);
    } else setI(i + 1);
  };

  if (!questions.length) return <p className="text-center text-sm text-muted-foreground">Not enough words for a quiz in this topic yet.</p>;
  if (!q) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
        <p className="text-4xl font-semibold tabular-nums">{score}/{questions.length}</p>
        <p className="mt-2 text-sm text-muted-foreground">Missed words have been scheduled for review soon.{xp ? ` +${xp} XP.` : ""}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button asChild variant="secondary"><Link href="/dashboard/vocabulary">Back to vocabulary</Link></Button>
          <Button onClick={() => window.location.reload()}>New quiz</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <ProgressBar value={(i / questions.length) * 100} className="flex-1" />
        <span className="tabular-nums">{i + 1}/{questions.length}</span>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-6">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Which word matches this definition?</p>
        <p className="mt-2 text-lg">{q.card.definition}</p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {q.options.map((opt) => {
            const isKey = opt === q.card.word;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => choose(opt)}
                disabled={!!picked}
                className={cn(
                  "flex items-center justify-between rounded-lg border px-4 py-3 text-left font-medium transition-colors",
                  !picked && "border-border hover:border-primary/50 hover:bg-primary-soft/40",
                  picked && isKey && "border-success bg-success-soft",
                  picked === opt && !isKey && "border-danger bg-danger-soft",
                  picked && !isKey && picked !== opt && "border-border opacity-60",
                )}
              >
                {opt}
                {picked && isKey && <CheckCircle2 className="size-4 text-success" />}
                {picked === opt && !isKey && <XCircle className="size-4 text-danger" />}
              </button>
            );
          })}
        </div>
        {picked && q.card.example && <p className="mt-4 text-sm italic text-muted-foreground">&ldquo;{q.card.example}&rdquo;</p>}
      </div>
      {picked && (
        <div className="flex justify-end">
          <Button onClick={next}>{i + 1 >= questions.length ? "See results" : "Next"}</Button>
        </div>
      )}
    </div>
  );
}
