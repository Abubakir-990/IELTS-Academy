"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";
import { cn } from "@/lib/utils/cn";

export interface Exercise {
  id: string;
  type: "choice" | "gap";
  prompt: string;
  options?: string[];
}
interface Result {
  id: string;
  correct: boolean;
  given: string | null;
  answers: string[];
  explanation: string | null;
}
interface Help {
  explanation: string;
  rule: string;
  examples: string[];
}

export function GrammarQuiz({ slug, exercises, language, aiConfigured }: { slug: string; exercises: Exercise[]; language: "en" | "uz" | "ru"; aiConfigured: boolean }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, Result> | null>(null);
  const [score, setScore] = useState<{ score: number; total: number; xp: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState<Record<string, Help | "loading">>({});

  const submit = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/grammar/${slug}/attempt`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not grade your quiz.");
      setResults(Object.fromEntries((json.results as Result[]).map((r) => [r.id, r])));
      setScore({ score: json.score, total: json.total, xp: json.xp });
      window.scrollTo({ top: document.getElementById("quiz")?.offsetTop ?? 0, behavior: "smooth" });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const explain = async (ex: Exercise) => {
    setHelp((h) => ({ ...h, [ex.id]: "loading" }));
    try {
      const res = await fetch(`/api/grammar/${slug}/explain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exerciseId: ex.id, userAnswer: answers[ex.id] ?? "", language }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not get an explanation.");
      setHelp((h) => ({ ...h, [ex.id]: json as Help }));
    } catch (e) {
      toast.error((e as Error).message);
      setHelp((h) => {
        const n = { ...h };
        delete n[ex.id];
        return n;
      });
    }
  };

  const reset = () => {
    setAnswers({});
    setResults(null);
    setScore(null);
    setHelp({});
  };

  const answeredAll = exercises.every((e) => (answers[e.id] ?? "").trim());

  return (
    <div id="quiz" className="space-y-4 scroll-mt-24">
      {score && (
        <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4", score.score === score.total ? "border-success/40 bg-success-soft" : "border-border bg-surface")}>
          <p className="font-medium">
            You scored {score.score}/{score.total}.{score.xp > 0 ? ` +${score.xp} XP` : " (XP is awarded once per lesson per day)"}
          </p>
          <Button variant="secondary" size="sm" onClick={reset}><RotateCcw /> Try again</Button>
        </div>
      )}
      <ol className="space-y-4">
        {exercises.map((ex, i) => {
          const r = results?.[ex.id];
          const h = help[ex.id];
          return (
            <li key={ex.id} className={cn("rounded-xl border bg-surface p-4", r ? (r.correct ? "border-success/50" : "border-danger/50") : "border-border")}>
              <p className="text-[15px]"><span className="mr-2 font-semibold text-muted-foreground">{i + 1}.</span>{ex.prompt}</p>
              {ex.type === "choice" && ex.options ? (
                <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={`Question ${i + 1}`}>
                  {ex.options.map((o) => {
                    const sel = answers[ex.id] === o;
                    const isKey = r?.answers.includes(o);
                    return (
                      <button
                        key={o}
                        type="button"
                        role="radio"
                        aria-checked={sel}
                        disabled={!!results}
                        onClick={() => setAnswers((a) => ({ ...a, [ex.id]: o }))}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-sm transition-colors",
                          sel ? "border-primary bg-primary-soft font-medium text-primary" : "border-border hover:bg-muted",
                          r && isKey && "border-success bg-success-soft text-success",
                          r && sel && !isKey && "border-danger bg-danger-soft text-danger",
                        )}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <Input
                  className="mt-3 max-w-sm"
                  value={answers[ex.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [ex.id]: e.target.value }))}
                  disabled={!!results}
                  aria-label={`Answer for question ${i + 1}`}
                  autoComplete="off"
                  spellCheck={false}
                />
              )}
              {r && (
                <div className="mt-3 space-y-2 text-sm">
                  <p className={cn("flex items-center gap-1.5 font-medium", r.correct ? "text-success" : "text-danger")}>
                    {r.correct ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                    {r.correct ? "Correct" : `Answer: ${r.answers.join(" / ")}`}
                  </p>
                  {r.explanation && <p className="text-muted-foreground">{r.explanation}</p>}
                  {!r.correct && aiConfigured && !h && (
                    <Button size="sm" variant="ghost" onClick={() => explain(ex)}><Sparkles /> Explain my mistake</Button>
                  )}
                  {h === "loading" && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Thinking…</p>}
                  {h && h !== "loading" && (
                    <div className="space-y-1.5 rounded-lg bg-muted/60 p-3">
                      <p>{h.explanation}</p>
                      <p className="font-medium">{h.rule}</p>
                      <ul className="list-disc pl-5">{h.examples.map((e, j) => <li key={j}>{e}</li>)}</ul>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!results && (
        <div className="flex items-center justify-end gap-3">
          {!answeredAll && <span className="text-sm text-muted-foreground">Answer every question to check.</span>}
          <Button onClick={submit} loading={busy} disabled={!answeredAll}>Check answers</Button>
        </div>
      )}
    </div>
  );
}
