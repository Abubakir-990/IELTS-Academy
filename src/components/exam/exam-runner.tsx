"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, CloudOff, Expand, FileText, Flag, Headphones, Loader2, PenLine, Shrink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/overlays";
import { LogoMark } from "@/components/layout/logo";
import { QuestionGroupView, type AnswerState } from "@/components/exam/question-renderers";
import { AudioPlayer } from "@/components/exam/audio-player";
import { PassageView } from "@/components/exam/passage-view";
import { WritingVisualView } from "@/components/writing/visual";
import { cn } from "@/lib/utils/cn";
import { countWords, formatDuration } from "@/lib/utils/format";
import type { AttemptProgress, SectionDTO, Skill } from "@/types/domain";

export interface ExamRunnerProps {
  attemptId: string;
  testTitle: string;
  mode: "exam" | "practice";
  sections: SectionDTO[];
  progress: AttemptProgress;
  minutes: Partial<Record<Skill, number>>;
  serverNow: string;
  initialAnswers: Record<string, AnswerState>;
  initialWriting: Record<string, string>;
}

const SKILL_ICON = { listening: Headphones, reading: BookOpen, writing: PenLine, speaking: PenLine } as const;
const SKILL_LABEL: Record<Skill, string> = { listening: "Listening", reading: "Reading", writing: "Writing", speaking: "Speaking" };

type SaveState = "saved" | "saving" | "error";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error ?? "Request failed"), { code: json.code, status: res.status });
  return json;
}

export function ExamRunner(props: ExamRunnerProps) {
  const { attemptId, mode, sections, progress, minutes } = props;
  const router = useRouter();
  // Measured once on mount: server clock minus client clock.
  const [clockOffset] = useState(() => new Date(props.serverNow).getTime() - Date.now());
  const openSkills = progress.order.filter((s) => !progress.closed[s]);
  const [skill, setSkill] = useState<Skill>(progress.current ?? openSkills[0] ?? progress.order[0]!);
  const skillSections = sections.filter((s) => s.skill === skill);
  const [part, setPart] = useState(0);
  const section = skillSections[Math.min(part, skillSections.length - 1)];

  const [answers, setAnswers] = useState<Record<string, AnswerState>>(() => {
    const backup = typeof window !== "undefined" ? localStorage.getItem(`ia-attempt-${attemptId}`) : null;
    if (backup) {
      try {
        return { ...props.initialAnswers, ...(JSON.parse(backup) as Record<string, AnswerState>) };
      } catch {
        /* ignore */
      }
    }
    return props.initialAnswers;
  });
  const [writing, setWriting] = useState<Record<string, string>>(props.initialWriting);
  const dirty = useRef<Set<string>>(new Set(Object.keys(answers).filter((k) => props.initialAnswers[k]?.answer !== answers[k]?.answer)));
  const dirtyWriting = useRef<Set<string>>(new Set());
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [mobilePane, setMobilePane] = useState<"passage" | "questions">("passage");
  const [splitPct, setSplitPct] = useState(52);
  const [now, setNow] = useState(() => Date.now() + clockOffset);
  const finishingRef = useRef(false);

  const deadline = useMemo(() => {
    const started = progress.started[skill];
    const mins = minutes[skill];
    return mode === "exam" && started && mins ? new Date(started).getTime() + mins * 60_000 : null;
  }, [progress.started, skill, minutes, mode]);
  const remaining = deadline ? Math.max(0, Math.floor((deadline - now) / 1000)) : null;
  const elapsed = progress.started[skill] ? Math.max(0, Math.floor((now - new Date(progress.started[skill]!).getTime()) / 1000)) : 0;

  /* ---------- persistence ---------- */
  useEffect(() => {
    localStorage.setItem(`ia-attempt-${attemptId}`, JSON.stringify(answers));
  }, [answers, attemptId]);

  const flushAnswers = useCallback(async () => {
    const ids = [...dirty.current];
    if (ids.length === 0) return true;
    dirty.current = new Set();
    setSaveState("saving");
    try {
      for (let i = 0; i < ids.length; i += 60) {
        await post(`/api/attempts/${attemptId}/answers`, {
          answers: ids.slice(i, i + 60).map((id) => ({ questionId: id, answer: answers[id]?.answer ?? null, flagged: !!answers[id]?.flagged })),
        });
      }
      setSaveState("saved");
      return true;
    } catch (e) {
      const err = e as Error & { code?: string };
      if (err.code === "locked" || err.code === "submitted") {
        toast.error(err.message);
        router.refresh();
        return false;
      }
      ids.forEach((id) => dirty.current.add(id));
      setSaveState("error");
      return false;
    }
  }, [answers, attemptId, router]);

  const flushWriting = useCallback(async () => {
    const ids = [...dirtyWriting.current];
    if (!ids.length) return true;
    dirtyWriting.current = new Set();
    setSaveState("saving");
    try {
      for (const sectionId of ids) await post(`/api/attempts/${attemptId}/writing`, { sectionId, content: writing[sectionId] ?? "" });
      setSaveState("saved");
      return true;
    } catch {
      ids.forEach((id) => dirtyWriting.current.add(id));
      setSaveState("error");
      return false;
    }
  }, [attemptId, writing]);

  useEffect(() => {
    const t = setTimeout(() => void flushAnswers(), 1200);
    return () => clearTimeout(t);
  }, [answers, flushAnswers]);
  useEffect(() => {
    const t = setTimeout(() => void flushWriting(), 2500);
    return () => clearTimeout(t);
  }, [writing, flushWriting]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current.size || dirtyWriting.current.size) e.preventDefault();
    };
    const hide = () => {
      if (document.visibilityState === "hidden") {
        void flushAnswers();
        void flushWriting();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [flushAnswers, flushWriting]);

  /* ---------- timer ---------- */
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + clockOffset), 1000);
    return () => clearInterval(t);
  }, [clockOffset]);

  const isLastSkill = mode === "exam" ? progress.order.indexOf(skill) === progress.order.length - 1 : true;

  const finish = useCallback(
    async (opts: { auto?: boolean } = {}) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      setBusy(true);
      await flushAnswers();
      await flushWriting();
      try {
        if (mode === "exam" && !isLastSkill) {
          const res = await post(`/api/attempts/${attemptId}/advance`, { from: skill });
          if (res.submitted) {
            localStorage.removeItem(`ia-attempt-${attemptId}`);
            router.push(`/dashboard/results/${attemptId}`);
            return;
          }
          if (opts.auto) toast.info(`Time is up for ${SKILL_LABEL[skill]}. The next part has started.`);
          router.refresh();
        } else {
          await post(`/api/attempts/${attemptId}/submit`, {});
          localStorage.removeItem(`ia-attempt-${attemptId}`);
          if (opts.auto) toast.info("Time is up. Your test has been submitted.");
          router.push(`/dashboard/results/${attemptId}`);
        }
      } catch (e) {
        toast.error((e as Error).message);
        finishingRef.current = false;
        setBusy(false);
      }
    },
    [attemptId, flushAnswers, flushWriting, isLastSkill, mode, router, skill],
  );

  useEffect(() => {
    if (remaining === null) return;
    if (remaining === 600) toast.warning("10 minutes remaining");
    if (remaining === 300) toast.warning("5 minutes remaining");
    if (remaining !== 0) return;
    // Defer so the submit state updates happen outside the effect body.
    const t = setTimeout(() => void finish({ auto: true }), 0);
    return () => clearTimeout(t);
  }, [remaining, finish]);

  /* ---------- answering ---------- */
  const onAnswer = (questionId: string, value: string | null) => {
    dirty.current.add(questionId);
    setAnswers((a) => ({ ...a, [questionId]: { answer: value, flagged: a[questionId]?.flagged ?? false } }));
  };
  const onToggleFlag = (questionId: string) => {
    dirty.current.add(questionId);
    setAnswers((a) => ({ ...a, [questionId]: { answer: a[questionId]?.answer ?? null, flagged: !a[questionId]?.flagged } }));
  };
  const onWrite = (sectionId: string, text: string) => {
    dirtyWriting.current.add(sectionId);
    setWriting((w) => ({ ...w, [sectionId]: text }));
  };

  const skillQuestions = skillSections.flatMap((s, si) => s.groups.flatMap((g) => g.questions.map((q) => ({ q, si }))));
  const unanswered = skillQuestions.filter(({ q }) => !answers[q.id]?.answer).length;
  const flaggedCount = skillQuestions.filter(({ q }) => answers[q.id]?.flagged).length;

  const goToQuestion = (n: number) => {
    const found = skillQuestions.find(({ q }) => q.number === n);
    if (!found) return;
    setPart(found.si);
    setMobilePane("questions");
    setTimeout(() => document.getElementById(`q-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      /* unsupported */
    }
  };

  /* ---------- drag to resize (reading) ---------- */
  const onDragStart = (e: React.PointerEvent) => {
    const container = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const move = (ev: PointerEvent) => setSplitPct(Math.min(75, Math.max(25, ((ev.clientX - container.left) / container.width) * 100)));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  if (!section) return <p className="p-8">This part has no content.</p>;
  const SkillIcon = SKILL_ICON[skill];
  const lowTime = remaining !== null && remaining <= 300;

  const questionsPane = (
    <div className="space-y-4">
      {section.instructions && <p className="text-sm text-muted-foreground">{section.instructions}</p>}
      {section.groups.map((g) => (
        <QuestionGroupView key={g.id} group={g} answers={answers} onAnswer={onAnswer} onToggleFlag={onToggleFlag} />
      ))}
    </div>
  );

  return (
    <div className="flex h-dvh flex-col bg-background">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface px-3 sm:px-5">
        <LogoMark className="size-7 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{props.testTitle}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <SkillIcon className="size-3.5" /> {SKILL_LABEL[skill]} · {mode === "exam" ? "Exam mode" : "Practice mode"}
          </p>
        </div>
        <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex" aria-live="polite">
          {saveState === "saving" && <><Loader2 className="size-3.5 animate-spin" /> Saving</>}
          {saveState === "saved" && <><CheckCircle2 className="size-3.5 text-success" /> Saved</>}
          {saveState === "error" && <><CloudOff className="size-3.5 text-danger" /> Offline — retrying</>}
        </span>
        <div
          className={cn("rounded-lg px-2.5 py-1 font-mono text-sm font-semibold tabular-nums", lowTime ? "bg-danger-soft text-danger" : "bg-muted")}
          role="timer"
          aria-label={remaining !== null ? "Time remaining" : "Time elapsed"}
        >
          {remaining !== null ? formatDuration(remaining) : formatDuration(elapsed)}
        </div>
        <Button size="icon-sm" variant="ghost" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} className="hidden sm:inline-flex">
          {fullscreen ? <Shrink /> : <Expand />}
        </Button>
        <Button size="sm" onClick={() => setConfirmOpen(true)} disabled={busy}>
          {isLastSkill ? "Submit" : `Finish ${SKILL_LABEL[skill]}`}
        </Button>
      </header>

      {/* Skill & part tabs */}
      <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-border bg-surface px-3 py-2 scrollbar-thin sm:px-5">
        {mode === "practice" && progress.order.length > 1 &&
          progress.order.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => { setSkill(s); setPart(0); }}
              className={cn("rounded-md px-3 py-1 text-sm", s === skill ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted")}
            >
              {SKILL_LABEL[s]}
            </button>
          ))}
        {skillSections.length > 1 &&
          skillSections.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setPart(i)}
              className={cn("whitespace-nowrap rounded-md px-3 py-1 text-sm", i === part ? "bg-primary-soft font-medium text-primary" : "text-muted-foreground hover:bg-muted")}
            >
              {s.title}
            </button>
          ))}
      </div>

      {/* Content */}
      <main className="min-h-0 flex-1">
        {skill === "listening" && (
          <div className="mx-auto h-full max-w-4xl space-y-4 overflow-y-auto p-4 pb-8 scrollbar-thin sm:p-6">
            {section.audio?.url ? (
              <AudioPlayer key={section.id} src={section.audio.url} mode={mode} storageKey={`ia-audio-${attemptId}-${section.id}`} />
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3 text-sm">
                <AlertTriangle className="size-4 text-warning" /> No audio is attached to this part yet.
              </div>
            )}
            {questionsPane}
          </div>
        )}

        {skill === "reading" && (
          <>
            <div className="flex border-b border-border bg-surface lg:hidden">
              {(["passage", "questions"] as const).map((p) => (
                <button key={p} type="button" onClick={() => setMobilePane(p)} className={cn("flex-1 py-2 text-sm capitalize", mobilePane === p ? "border-b-2 border-primary font-medium text-primary" : "text-muted-foreground")}>
                  {p}
                </button>
              ))}
            </div>
            <div className="relative flex h-[calc(100%-41px)] lg:h-full">
              <div
                className={cn("h-full overflow-y-auto p-4 scrollbar-thin sm:p-6 lg:block lg:w-[var(--split)] lg:flex-none", mobilePane === "passage" ? "block w-full" : "hidden")}
                style={{ "--split": `${splitPct}%` } as React.CSSProperties}
              >
                {section.passages.map((p) => <PassageView key={p.id} passage={p} storageKey={`ia-hl-${attemptId}-${p.id}`} />)}
              </div>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize passage and questions"
                tabIndex={0}
                onPointerDown={onDragStart}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") setSplitPct((p) => Math.max(25, p - 3));
                  if (e.key === "ArrowRight") setSplitPct((p) => Math.min(75, p + 3));
                }}
                className="hidden w-1.5 shrink-0 cursor-col-resize bg-border transition-colors hover:bg-primary/50 lg:block"
              />
              <div className={cn("h-full flex-1 overflow-y-auto bg-background p-4 scrollbar-thin sm:p-6 lg:block", mobilePane === "questions" ? "block" : "hidden")}>
                {questionsPane}
              </div>
            </div>
          </>
        )}

        {skill === "writing" && section.writingPrompt && (
          <div className="grid h-full lg:grid-cols-2">
            <div className="space-y-4 overflow-y-auto border-b border-border p-4 scrollbar-thin sm:p-6 lg:border-b-0 lg:border-r">
              <Badge variant="neutral">Task {section.writingPrompt.taskNumber} · about {section.writingPrompt.timeMinutes} minutes</Badge>
              <p className="whitespace-pre-line text-[15px] leading-relaxed">{section.writingPrompt.prompt}</p>
              {section.writingPrompt.visual && <WritingVisualView visual={section.writingPrompt.visual} />}
              <p className="text-sm text-muted-foreground">Write at least {section.writingPrompt.minWords} words.</p>
            </div>
            <div className="flex min-h-[50vh] flex-col p-4 sm:p-6">
              <label htmlFor={`w-${section.id}`} className="sr-only">Your answer for Task {section.writingPrompt.taskNumber}</label>
              <textarea
                id={`w-${section.id}`}
                value={writing[section.id] ?? ""}
                onChange={(e) => onWrite(section.id, e.target.value)}
                spellCheck={false}
                className="min-h-0 flex-1 resize-none rounded-xl border border-input bg-surface p-4 text-[15px] leading-relaxed outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
                placeholder="Start writing here…"
              />
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>
                  Word count: <strong className={cn("tabular-nums", countWords(writing[section.id] ?? "") >= section.writingPrompt.minWords ? "text-success" : "text-foreground")}>{countWords(writing[section.id] ?? "")}</strong> / {section.writingPrompt.minWords}
                </span>
                <span>Spell-check is off, as in the real test.</span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Question navigator */}
      {skill !== "writing" && (
        <footer className="shrink-0 border-t border-border bg-surface px-3 py-2 sm:px-5">
          <div className="flex items-center gap-2">
            <Button size="icon-sm" variant="ghost" onClick={() => setPart((p) => Math.max(0, p - 1))} disabled={part === 0} aria-label="Previous part">
              <ChevronLeft />
            </Button>
            <nav className="flex flex-1 gap-1 overflow-x-auto py-1 scrollbar-thin" aria-label="Question navigator">
              {skillQuestions.map(({ q, si }) => {
                const a = answers[q.id];
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => goToQuestion(q.number)}
                    aria-label={`Question ${q.number}${a?.answer ? ", answered" : ""}${a?.flagged ? ", flagged" : ""}`}
                    className={cn(
                      "relative flex size-8 shrink-0 items-center justify-center rounded-md border text-xs tabular-nums transition-colors",
                      a?.answer ? "border-primary bg-primary text-white" : "border-border hover:bg-muted",
                      si === part && !a?.answer && "border-primary/50",
                    )}
                  >
                    {q.number}
                    {a?.flagged && <Flag className="absolute -right-1 -top-1 size-3 text-warning" fill="currentColor" />}
                  </button>
                );
              })}
            </nav>
            <Button size="icon-sm" variant="ghost" onClick={() => setPart((p) => Math.min(skillSections.length - 1, p + 1))} disabled={part >= skillSections.length - 1} aria-label="Next part">
              <ChevronRight />
            </Button>
          </div>
        </footer>
      )}
      {skill === "writing" && skillSections.length > 1 && (
        <footer className="flex shrink-0 justify-center gap-2 border-t border-border bg-surface p-2">
          {skillSections.map((s, i) => (
            <Button key={s.id} size="sm" variant={i === part ? "soft" : "ghost"} onClick={() => setPart(i)}>
              <FileText /> {s.title} · {countWords(writing[s.id] ?? "")} words
            </Button>
          ))}
        </footer>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogTitle>{isLastSkill ? "Submit your test?" : `Finish ${SKILL_LABEL[skill]}?`}</DialogTitle>
          <DialogDescription>
            {isLastSkill
              ? "Your answers will be scored and you can review every question afterwards."
              : `You will not be able to return to ${SKILL_LABEL[skill]} after moving on.`}
          </DialogDescription>
          {skill !== "writing" && (unanswered > 0 || flaggedCount > 0) && (
            <div className="mt-4 space-y-1 rounded-lg bg-warning-soft p-3 text-sm">
              {unanswered > 0 && <p>{unanswered} question{unanswered === 1 ? " is" : "s are"} unanswered.</p>}
              {flaggedCount > 0 && <p>{flaggedCount} question{flaggedCount === 1 ? " is" : "s are"} flagged for review.</p>}
            </div>
          )}
          {skill === "writing" &&
            skillSections.some((s) => s.writingPrompt && countWords(writing[s.id] ?? "") < s.writingPrompt.minWords) && (
              <p className="mt-4 rounded-lg bg-warning-soft p-3 text-sm">One or more tasks are below the minimum word count.</p>
            )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Keep working</Button>
            <Button loading={busy} onClick={() => { setConfirmOpen(false); void finish(); }}>
              {isLastSkill ? "Submit test" : "Continue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
