"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Clock, History, Loader2, RotateCcw, Send, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/overlays";
import { WritingVisualView } from "@/components/writing/visual";
import { countWords, formatRelative } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { WritingPromptDTO } from "@/types/domain";

export interface DraftSnapshot {
  id: string;
  createdAt: string;
  wordCount: number;
  content: string;
}

interface Props {
  prompt: WritingPromptDTO;
  initial: { submissionId: string | null; content: string; timeSpentSeconds: number };
  history: DraftSnapshot[];
  aiConfigured: boolean;
  quota: { used: number; limit: number };
}

type SaveState = "idle" | "saving" | "saved" | "error";
const SNAPSHOT_EVERY_MS = 60_000;

async function api<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Request failed");
  return json as T;
}

function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function WritingEditor({ prompt, initial, history: initialHistory, aiConfigured, quota }: Props) {
  const router = useRouter();
  const [content, setContent] = useState(initial.content);
  const [elapsed, setElapsed] = useState(initial.timeSpentSeconds);
  const [strict, setStrict] = useState(false);
  const [strictStart, setStrictStart] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>(initial.content ? "saved" : "idle");
  const [history, setHistory] = useState(initialHistory);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submissionId = useRef(initial.submissionId);
  const savedContent = useRef(initial.content);
  const lastSnapshotAt = useRef(0);
  const contentRef = useRef(content);
  const elapsedRef = useRef(elapsed);
  useEffect(() => {
    contentRef.current = content;
    elapsedRef.current = elapsed;
  });

  const words = countWords(content);
  const enough = words >= prompt.minWords;
  const recommended = prompt.timeMinutes * 60;
  const strictRemaining = recommended - (elapsed - strictStart);

  // Timer: counts while the tab is visible.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setElapsed((e) => e + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (strict && strictRemaining === 0) toast.warning("Time's up. In the real test you would stop writing now.");
  }, [strict, strictRemaining]);

  const ensureSubmission = useCallback(async () => {
    if (submissionId.current) return submissionId.current;
    const { id } = await api<{ id: string }>("/api/writing/submissions", "POST", { promptId: prompt.id });
    submissionId.current = id;
    return id;
  }, [prompt.id]);

  const save = useCallback(
    async (opts: { snapshot?: boolean } = {}) => {
      const text = contentRef.current;
      if (text === savedContent.current && !opts.snapshot) return;
      if (!text.trim() && !submissionId.current) return;
      setSaveState("saving");
      try {
        const id = await ensureSubmission();
        const snapshot = opts.snapshot ?? Date.now() - lastSnapshotAt.current > SNAPSHOT_EVERY_MS;
        await api(`/api/writing/submissions/${id}`, "PATCH", { content: text, timeSpentSeconds: elapsedRef.current, snapshot });
        savedContent.current = text;
        if (snapshot) {
          lastSnapshotAt.current = Date.now();
          setHistory((h) =>
            h[0]?.content === text ? h : [{ id: `local-${Date.now()}`, createdAt: new Date().toISOString(), wordCount: countWords(text), content: text }, ...h].slice(0, 30),
          );
        }
        setSaveState("saved");
      } catch (e) {
        setSaveState("error");
        toast.error((e as Error).message);
      }
    },
    [ensureSubmission],
  );

  // Debounced autosave.
  useEffect(() => {
    if (content === savedContent.current) return;
    const id = setTimeout(() => void save(), 2000);
    return () => clearTimeout(id);
  }, [content, save]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (contentRef.current !== savedContent.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const submit = async () => {
    setSubmitting(true);
    try {
      const id = await ensureSubmission();
      const res = await api<{ url: string }>(`/api/writing/submissions/${id}/submit`, "POST", { content, timeSpentSeconds: elapsed });
      savedContent.current = content;
      toast.success("Submitted. Your feedback is being prepared.");
      router.push(res.url);
    } catch (e) {
      toast.error((e as Error).message);
      setSubmitting(false);
      setConfirmOpen(false);
    }
  };

  const restore = (snap: DraftSnapshot) => {
    if (content.trim() && !window.confirm("Replace your current text with this saved version?")) return;
    setContent(snap.content);
  };

  const quotaLeft = Math.max(0, quota.limit - quota.used);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* Prompt */}
      <div className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:pr-1 scrollbar-thin">
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge>Task {prompt.taskNumber}</Badge>
            <Badge variant="neutral">{prompt.examTrack === "academic" ? "Academic" : "General Training"}</Badge>
            <Badge variant="neutral"><Clock /> {prompt.timeMinutes} min</Badge>
          </div>
          <p className="whitespace-pre-line text-[15px] leading-relaxed">{prompt.prompt}</p>
          {prompt.visual && <div className="mt-4"><WritingVisualView visual={prompt.visual} /></div>}
          <p className="mt-4 text-sm text-muted-foreground">Write at least {prompt.minWords} words.</p>
        </div>

        {history.length > 0 && (
          <details className="rounded-xl border border-border bg-surface p-4">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <History className="size-4" /> Saved versions ({history.length})
            </summary>
            <ul className="mt-3 divide-y divide-border text-sm">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted-foreground">{formatRelative(h.createdAt)} · {h.wordCount} words</span>
                  <Button size="sm" variant="ghost" onClick={() => restore(h)}><RotateCcw /> Restore</Button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {/* Editor */}
      <div className="flex min-h-[60dvh] flex-col rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5 text-sm">
          <div className="flex items-center gap-3">
            <span className={cn("flex items-center gap-1.5 tabular-nums", strict && strictRemaining <= 300 && "font-semibold text-danger")} aria-live="off">
              <Timer className="size-4" />
              {strict ? `${clock(strictRemaining)} left` : `${clock(elapsed)} elapsed`}
            </span>
            <label className="flex cursor-pointer items-center gap-1.5 text-muted-foreground">
              <input
                type="checkbox"
                checked={strict}
                onChange={(e) => {
                  setStrict(e.target.checked);
                  setStrictStart(elapsed);
                }}
                className="size-4 accent-[var(--primary)]"
              />
              Exam timer ({prompt.timeMinutes} min)
            </label>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
            {saveState === "saving" && (<><Loader2 className="size-3.5 animate-spin" /> Saving…</>)}
            {saveState === "saved" && (<><Check className="size-3.5 text-success" /> Saved</>)}
            {saveState === "error" && <span className="text-danger">Not saved. Retrying on next change.</span>}
          </span>
        </div>
        <label htmlFor="writing-answer" className="sr-only">Your response</label>
        <textarea
          id="writing-answer"
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, 20000))}
          onBlur={() => void save()}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="sentences"
          placeholder={prompt.taskNumber === 1 && prompt.examTrack === "general" ? "Dear …" : "Start writing your response here…"}
          className="min-h-[50dvh] flex-1 resize-none bg-transparent px-5 py-4 text-[15px] leading-7 outline-none placeholder:text-muted-foreground"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
          <div className="text-sm">
            <span className={cn("font-semibold tabular-nums", enough ? "text-success" : "text-foreground")}>{words}</span>
            <span className="text-muted-foreground"> / {prompt.minWords} words</span>
            <p className="text-xs text-muted-foreground">Spell-check is off, as in the computer-delivered test.</p>
          </div>
          <div className="flex items-center gap-2">
            {aiConfigured && <span className="hidden text-xs text-muted-foreground sm:inline">{quotaLeft} of {quota.limit} evaluations left today</span>}
            <Button onClick={() => (enough ? submit() : setConfirmOpen(true))} disabled={!aiConfigured || words < 20 || submitting || quotaLeft === 0} loading={submitting}>
              {!submitting && <Send />} Submit for feedback
            </Button>
          </div>
        </div>
        {!aiConfigured && (
          <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
            AI evaluation isn&apos;t configured on this server, so submission is disabled. Your draft is still saved automatically.
          </p>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogTitle>Submit with fewer than {prompt.minWords} words?</DialogTitle>
          <DialogDescription>
            You&apos;ve written {words} words. In the real test, responses under the minimum length lose marks for Task Achievement/Response. You can keep writing or submit anyway.
          </DialogDescription>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Keep writing</Button>
            <Button onClick={submit} loading={submitting}>Submit anyway</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
