"use client";

import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Headphones, Mic, PenLine, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";
import { ProgressBar } from "@/components/ui/misc";
import { cn } from "@/lib/utils/cn";
import { BAND_OPTIONS } from "@/lib/validations/auth";
import { saveOnboardingPreferences, submitDiagnostic, skipDiagnostic } from "@/features/onboarding/actions";
import type { DiagnosticQuestion } from "@/features/diagnostic/questions";
import type { Cefr, ExamTrack, Skill } from "@/types/domain";

interface Initial {
  name: string;
  englishLevel: Cefr | null;
  targetBand: number | null;
  examTrack: ExamTrack;
  examDate: string | null;
  dailyStudyMinutes: number | null;
  weakestSkill: Skill | null;
}

const LEVELS: { value: Cefr; label: string; text: string }[] = [
  { value: "A1", label: "A1 · Beginner", text: "I know basic words and phrases." },
  { value: "A2", label: "A2 · Elementary", text: "I can handle simple everyday situations." },
  { value: "B1", label: "B1 · Intermediate", text: "I can talk about familiar topics with some mistakes." },
  { value: "B2", label: "B2 · Upper-intermediate", text: "I can discuss many topics fairly fluently." },
  { value: "C1", label: "C1 · Advanced", text: "I use English flexibly for study and work." },
  { value: "C2", label: "C2 · Proficient", text: "My English is close to a native speaker's." },
];

const MINUTES = [15, 30, 45, 60, 90, 120];
const SKILLS: { value: Skill; label: string; icon: typeof Headphones }[] = [
  { value: "listening", label: "Listening", icon: Headphones },
  { value: "reading", label: "Reading", icon: BookOpen },
  { value: "writing", label: "Writing", icon: PenLine },
  { value: "speaking", label: "Speaking", icon: Mic },
];

function Choice({ selected, onClick, children, className }: { selected: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "rounded-xl border p-4 text-left transition-all hover:border-primary/50",
        selected ? "border-primary bg-primary-soft ring-1 ring-primary" : "border-border bg-surface",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function OnboardingWizard({ initial, questions }: { initial: Initial; questions: DiagnosticQuestion[] }) {
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<Cefr>(initial.englishLevel ?? "B1");
  const [target, setTarget] = useState<number>(initial.targetBand ?? 6.5);
  const [track, setTrack] = useState<ExamTrack>(initial.examTrack);
  const [examDate, setExamDate] = useState(initial.examDate ?? "");
  const [minutes, setMinutes] = useState(initial.dailyStudyMinutes ?? 45);
  const [weakest, setWeakest] = useState<Skill | null>(initial.weakestSkill);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [qIndex, setQIndex] = useState(0);
  const [pending, start] = useTransition();

  const TOTAL = 8;
  const next = () => setStep((s) => s + 1);
  const back = () => setStep((s) => Math.max(0, s - 1));

  const savePrefs = () =>
    start(async () => {
      const res = await saveOnboardingPreferences({
        englishLevel: level,
        targetBand: target,
        examTrack: track,
        examDate: examDate || undefined,
        dailyStudyMinutes: minutes,
        weakestSkill: weakest ?? "writing",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      if (res.error) toast.error(res.error);
      else next();
    });

  const q = questions[qIndex];
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-8 space-y-2">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Step {Math.min(step + 1, TOTAL)} of {TOTAL}</span>
          <span>{step < 7 ? "Your goals" : "Diagnostic test"}</span>
        </div>
        <ProgressBar value={step === 7 ? 7 + answeredCount / questions.length : step} max={TOTAL} label="Onboarding progress" />
      </div>

      <div key={step} className="animate-slide-up">
        {step === 0 && (
          <div className="space-y-6 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <Sparkles className="size-7" />
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight">Welcome{initial.name ? `, ${initial.name.split(" ")[0]}` : ""}!</h1>
              <p className="text-muted-foreground">
                A few quick questions and a 10-minute diagnostic will let us build a study plan around your goal.
              </p>
            </div>
            <Button size="lg" onClick={next}>
              Let&apos;s begin <ArrowRight />
            </Button>
          </div>
        )}

        {step === 1 && (
          <Step title="What is your current English level?" description="Pick the description that fits you best — the diagnostic will refine it.">
            <div className="grid gap-3 sm:grid-cols-2">
              {LEVELS.map((l) => (
                <Choice key={l.value} selected={level === l.value} onClick={() => setLevel(l.value)}>
                  <p className="font-medium">{l.label}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{l.text}</p>
                </Choice>
              ))}
            </div>
          </Step>
        )}

        {step === 2 && (
          <Step title="What overall band are you aiming for?" description="Check the requirement of your university, employer or visa.">
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {BAND_OPTIONS.map((b) => (
                <Choice key={b} selected={target === b} onClick={() => setTarget(b)} className="p-3 text-center">
                  <span className="text-lg font-semibold tabular-nums">{b.toFixed(1)}</span>
                </Choice>
              ))}
            </div>
          </Step>
        )}

        {step === 3 && (
          <Step title="Which IELTS module are you taking?">
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice selected={track === "academic"} onClick={() => setTrack("academic")}>
                <p className="font-medium">Academic</p>
                <p className="mt-1 text-sm text-muted-foreground">For university study and professional registration.</p>
              </Choice>
              <Choice selected={track === "general"} onClick={() => setTrack("general")}>
                <p className="font-medium">General Training</p>
                <p className="mt-1 text-sm text-muted-foreground">For work, training or migration.</p>
              </Choice>
            </div>
          </Step>
        )}

        {step === 4 && (
          <Step title="When is your exam?" description="Optional — it helps us pace your plan. You can change it later.">
            <Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="max-w-xs" aria-label="Exam date" />
            <button type="button" className="mt-3 block text-sm text-muted-foreground underline" onClick={() => setExamDate("")}>
              I haven&apos;t booked a date yet
            </button>
          </Step>
        )}

        {step === 5 && (
          <Step title="How much time can you study each day?">
            <div className="grid grid-cols-3 gap-2">
              {MINUTES.map((m) => (
                <Choice key={m} selected={minutes === m} onClick={() => setMinutes(m)} className="text-center">
                  <span className="font-semibold">{m < 60 ? `${m} min` : `${m / 60} h${m > 60 ? "" : ""}`}</span>
                </Choice>
              ))}
            </div>
          </Step>
        )}

        {step === 6 && (
          <Step title="Which skill do you find hardest?" description="We'll give it extra attention in your plan.">
            <div className="grid grid-cols-2 gap-3">
              {SKILLS.map((s) => (
                <Choice key={s.value} selected={weakest === s.value} onClick={() => setWeakest(s.value)} className="flex items-center gap-3">
                  <s.icon className="size-5 text-primary" />
                  <span className="font-medium">{s.label}</span>
                </Choice>
              ))}
            </div>
          </Step>
        )}

        {step === 7 && q && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium capitalize text-primary">{q.section}</p>
              <p className="text-sm tabular-nums text-muted-foreground">
                Question {qIndex + 1} / {questions.length}
              </p>
            </div>
            {q.passage && (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-border bg-surface p-4 text-sm leading-relaxed scrollbar-thin">
                {q.passage}
              </div>
            )}
            <h2 className="text-lg font-semibold">{q.prompt}</h2>
            <div className="grid gap-2" role="radiogroup" aria-label={q.prompt}>
              {q.options.map((o, i) => (
                <Choice
                  key={o}
                  selected={answers[q.id] === i}
                  onClick={() => {
                    setAnswers((a) => ({ ...a, [q.id]: i }));
                    if (qIndex < questions.length - 1) setTimeout(() => setQIndex((x) => x + 1), 180);
                  }}
                  className="flex items-center gap-3 py-3"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {o}
                </Choice>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button variant="ghost" onClick={() => setQIndex((x) => Math.max(0, x - 1))} disabled={qIndex === 0}>
                <ArrowLeft /> Previous
              </Button>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => start(() => skipDiagnostic())} disabled={pending}>
                  Skip test
                </Button>
                {qIndex < questions.length - 1 ? (
                  <Button variant="secondary" onClick={() => setQIndex((x) => x + 1)}>
                    Next <ArrowRight />
                  </Button>
                ) : (
                  <Button
                    loading={pending}
                    onClick={() =>
                      start(async () => {
                        const res = await submitDiagnostic(answers);
                        if (res?.error) toast.error(res.error);
                      })
                    }
                  >
                    Finish ({answeredCount}/{questions.length})
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {step >= 1 && step <= 6 && (
          <div className="mt-8 flex justify-between">
            <Button variant="ghost" onClick={back}>
              <ArrowLeft /> Back
            </Button>
            {step < 6 ? (
              <Button onClick={next}>
                Continue <ArrowRight />
              </Button>
            ) : (
              <Button onClick={savePrefs} loading={pending} disabled={!weakest}>
                Start diagnostic <ArrowRight />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Step({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}
