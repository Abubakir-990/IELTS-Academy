import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ClipboardCheck,
  Flag,
  Headphones,
  LineChart,
  Mic,
  PenLine,
  Sparkles,
  Timer,
  Target,
  CalendarCheck,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { PLANS, PLAN_ORDER, PAYMENTS_ENABLED } from "@/config/plans";
import { FAQ_ITEMS } from "@/config/marketing";
import { cn } from "@/lib/utils/cn";

export function Section({
  id,
  eyebrow,
  title,
  description,
  children,
  className,
  as: Heading = "h2",
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  /** Use "h1" for the first section of a page that has no hero. */
  as?: "h1" | "h2";
}) {
  return (
    <section id={id} className={cn("mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24", className)}>
      <div className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
        {eyebrow && <p className="mb-3 text-sm font-medium text-primary">{eyebrow}</p>}
        <Heading className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{title}</Heading>
        {description && <p className="mt-4 text-pretty text-muted-foreground sm:text-lg">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,color-mix(in_srgb,var(--primary)_14%,transparent),transparent)]"
      />
      <div className="mx-auto max-w-6xl px-4 pb-12 pt-16 text-center sm:px-6 sm:pt-24">
        <Badge className="mb-6 animate-fade-in">
          <Sparkles /> AI-powered IELTS preparation · Academic &amp; General Training
        </Badge>
        <h1 className="mx-auto max-w-3xl animate-slide-up text-balance text-4xl font-semibold tracking-tight sm:text-6xl">
          Your IELTS journey. <span className="text-primary">Smarter.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl animate-slide-up text-pretty text-lg text-muted-foreground [animation-delay:80ms]">
          Master all four IELTS skills with personalized AI-powered learning, realistic mock exams and actionable feedback.
        </p>
        <div className="mt-8 flex animate-slide-up flex-col items-center justify-center gap-3 [animation-delay:140ms] sm:flex-row">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/register">
              Start Free <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
            <Link href="/features">Explore Platform</Link>
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">No credit card required.</p>
      </div>
      <DashboardPreview />
    </section>
  );
}

/** Illustrative product preview with example values (not real user data). */
export function DashboardPreview() {
  const skills = [
    { name: "Listening", band: "7.0", icon: Headphones, pct: 78, color: "bg-chart-1" },
    { name: "Reading", band: "6.5", icon: BookOpen, pct: 72, color: "bg-chart-4" },
    { name: "Writing", band: "6.0", icon: PenLine, pct: 66, color: "bg-chart-3" },
    { name: "Speaking", band: "6.5", icon: Mic, pct: 72, color: "bg-chart-2" },
  ];
  const bars = [35, 52, 40, 68, 74, 60, 82];
  return (
    <div className="mx-auto max-w-5xl px-4 pb-8 sm:px-6">
      <figure className="relative rounded-2xl border border-border bg-surface p-2 shadow-elevated">
        <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div className="text-left">
              <p className="text-xs text-muted-foreground">Good evening</p>
              <p className="font-semibold">Your progress this week</p>
            </div>
            <Badge variant="neutral">Example preview</Badge>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            {skills.map((s) => (
              <div key={s.name} className="rounded-lg border border-border bg-surface p-3 text-left">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <s.icon className="size-3.5" /> {s.name}
                </div>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{s.band}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className={cn("h-full rounded-full", s.color)} style={{ width: `${s.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-surface p-3 text-left sm:col-span-2">
              <p className="text-xs text-muted-foreground">Study minutes</p>
              <div className="mt-3 flex h-24 items-end gap-2">
                {bars.map((h, i) => (
                  <div key={i} className="flex-1 rounded-t bg-primary/80" style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3 text-left">
              <p className="text-xs text-muted-foreground">Today&apos;s plan</p>
              <ul className="mt-2 space-y-2 text-sm">
                {["Reading: TFNG drill", "Writing Task 2 essay", "15 new words"].map((t, i) => (
                  <li key={t} className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex size-4 items-center justify-center rounded-full border",
                        i === 0 ? "border-success bg-success text-white" : "border-input",
                      )}
                    >
                      {i === 0 && <Check className="size-3" />}
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <figcaption className="sr-only">Illustrative preview of the student dashboard using example values.</figcaption>
      </figure>
    </div>
  );
}

const SKILL_CARDS = [
  {
    icon: Headphones,
    title: "Listening",
    text: "Four-section tests with 40 questions, a realistic exam player, form, map and table questions, and transcripts after you submit.",
    tint: "text-chart-1 bg-chart-1/10",
  },
  {
    icon: BookOpen,
    title: "Reading",
    text: "Academic and General Training passages in a split-screen view with highlighting, notes, flagging and detailed explanations.",
    tint: "text-chart-4 bg-chart-4/10",
  },
  {
    icon: PenLine,
    title: "Writing",
    text: "Task 1 charts, maps, processes and letters, plus Task 2 essays — with a timed editor, autosave and criterion-level AI feedback.",
    tint: "text-chart-3 bg-chart-3/10",
  },
  {
    icon: Mic,
    title: "Speaking",
    text: "A three-part AI examiner that asks natural follow-up questions, records your answers and evaluates them afterwards.",
    tint: "text-chart-2 bg-chart-2/10",
  },
];

export function SkillsGrid() {
  return (
    <Section
      id="skills"
      eyebrow="All four skills"
      title="Everything the IELTS tests, in one place"
      description="Practise each skill the way it appears on test day, then review every answer with clear explanations."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SKILL_CARDS.map((s) => (
          <div key={s.title} className="rounded-xl border border-border bg-surface p-6 shadow-card transition-shadow hover:shadow-elevated">
            <div className={cn("mb-4 flex size-10 items-center justify-center rounded-lg", s.tint)}>
              <s.icon className="size-5" />
            </div>
            <h3 className="font-semibold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

const AI_FEATURES = [
  { icon: PenLine, title: "Writing evaluation", text: "Scores for all four criteria, sentence-level corrections with explanations, and an improved model version of your answer." },
  { icon: Mic, title: "AI speaking examiner", text: "Natural Part 1–3 conversations with relevant follow-ups, then feedback on fluency, vocabulary, grammar and pronunciation." },
  { icon: MessageSquareText, title: "Atlas, your tutor", text: "Ask about grammar, strategies or your mistakes in English, Uzbek or Russian. Atlas knows your level and goals." },
  { icon: CalendarCheck, title: "Adaptive study plans", text: "Daily tasks built from your target band, exam date, available time and the weaknesses found in your results." },
];

export function AiFeatures() {
  return (
    <Section
      id="ai"
      eyebrow="AI learning"
      title="Feedback that tells you exactly what to fix"
      description="Every AI result is an unofficial estimate based on the public band descriptors — designed to show you the next step, not to replace an examiner."
      className="border-y border-border bg-surface sm:max-w-none"
    >
      <div className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2">
        {AI_FEATURES.map((f) => (
          <div key={f.title} className="flex gap-4 rounded-xl border border-border bg-background p-6">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <f.icon className="size-5" />
            </div>
            <div>
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function MockExamFeatures() {
  const items = [
    { icon: Timer, text: "Official timings with automatic submission" },
    { icon: Flag, text: "Flag questions and jump with the question navigator" },
    { icon: ShieldCheck, text: "Answers stay hidden until you submit" },
    { icon: ClipboardCheck, text: "Full review of every mistake afterwards" },
  ];
  return (
    <Section
      id="mock-exams"
      eyebrow="Mock examinations"
      title="Rehearse test day before test day"
      description="Full Academic and General Training mocks — Listening, Reading and Writing in one sitting, followed by a Speaking interview."
    >
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <ul className="space-y-4">
          {items.map((i) => (
            <li key={i.text} className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <i.icon className="size-4" />
              </span>
              <span className="text-[15px]">{i.text}</span>
            </li>
          ))}
        </ul>
        <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
            <span className="text-sm font-medium">Reading · Passage 2</span>
            <span className="rounded-md bg-muted px-2 py-1 font-mono text-sm tabular-nums">38:12</span>
          </div>
          <div className="grid grid-cols-10 gap-1.5">
            {Array.from({ length: 40 }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "flex aspect-square items-center justify-center rounded text-[11px] tabular-nums",
                  i < 17 ? "bg-primary text-white" : i === 19 || i === 22 ? "bg-warning text-white" : "bg-muted text-muted-foreground",
                )}
              >
                {i + 1}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Example question navigator: answered, flagged and remaining.</p>
        </div>
      </div>
    </Section>
  );
}

export function ProgressPreview() {
  const points = [5.5, 5.5, 6, 6, 6.5, 6.5, 7];
  const max = 9;
  const path = points.map((p, i) => `${(i / (points.length - 1)) * 100},${100 - (p / max) * 100}`).join(" ");
  return (
    <Section
      id="progress"
      eyebrow="Progress analytics"
      title="See your band move week by week"
      description="Every test, essay and speaking session feeds your skill bands, accuracy, study time and weakness analysis — calculated only from your own results."
      className="border-y border-border bg-surface sm:max-w-none"
    >
      <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-background p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-medium">Estimated overall band</p>
            <Badge variant="neutral">Example</Badge>
          </div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-48 w-full" aria-hidden>
            <polyline points={path} fill="none" stroke="var(--primary)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <div className="space-y-3">
          {[
            { icon: Target, title: "Weakness detection", text: "Spots question types and criteria that cost you the most marks." },
            { icon: Brain, title: "Smart recommendations", text: "Suggests the next lesson or drill based on real results." },
            { icon: LineChart, title: "Skill trends", text: "Separate trends for all four skills plus vocabulary growth." },
          ].map((c) => (
            <div key={c.title} className="flex gap-3 rounded-xl border border-border bg-background p-4">
              <c.icon className="mt-0.5 size-5 text-primary" />
              <div>
                <p className="text-sm font-medium">{c.title}</p>
                <p className="text-sm text-muted-foreground">{c.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

export function HowItWorks() {
  const steps = [
    { title: "Create your profile", text: "Tell us your target band, exam date, track and how much time you have each day." },
    { title: "Take the diagnostic", text: "A short placement test estimates your starting level across skills." },
    { title: "Follow your plan", text: "Get daily tasks for weak areas, with lessons, drills and mock exams." },
    { title: "Improve with feedback", text: "Review mistakes, get AI feedback and watch your estimated band rise." },
  ];
  return (
    <Section id="how-it-works" eyebrow="How it works" title="From first login to test day">
      <ol className="grid gap-4 md:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="relative rounded-xl border border-border bg-surface p-6 shadow-card">
            <span className="mb-4 flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
              {i + 1}
            </span>
            <h3 className="font-semibold">{s.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function PricingCards() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {PLAN_ORDER.map((tier) => {
        const plan = PLANS[tier];
        return (
          <div
            key={tier}
            className={cn(
              "flex flex-col rounded-2xl border bg-surface p-6 shadow-card",
              plan.highlighted ? "border-primary ring-1 ring-primary" : "border-border",
            )}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">{plan.name}</h3>
              {plan.highlighted && <Badge>Most popular</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{plan.tagline}</p>
            <p className="mt-6 text-3xl font-semibold tracking-tight">
              {plan.priceLabel}
              {tier === "free" && <span className="text-base font-normal text-muted-foreground"> / forever</span>}
            </p>
            <ul className="mt-6 flex-1 space-y-3">
              {plan.features.map((f) => (
                <li key={f} className="flex gap-2.5 text-sm">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" />
                  {f}
                </li>
              ))}
            </ul>
            <Button asChild className="mt-8" variant={tier === "free" ? "default" : "secondary"}>
              <Link href="/register">{tier === "free" ? "Start Free" : "Join and get notified"}</Link>
            </Button>
          </div>
        );
      })}
      {!PAYMENTS_ENABLED && (
        <p className="text-center text-xs text-muted-foreground lg:col-span-3">
          Online payments are not available yet. Pro and Premium pricing will be announced when payments launch. *Fair
          use applies.
        </p>
      )}
    </div>
  );
}

export function FaqList({ limit }: { limit?: number }) {
  const items = limit ? FAQ_ITEMS.slice(0, limit) : FAQ_ITEMS;
  return (
    <div className="mx-auto max-w-3xl divide-y divide-border rounded-xl border border-border bg-surface">
      {items.map((item) => (
        <details key={item.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
            {item.q}
            <span className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>
              +
            </span>
          </summary>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
        </details>
      ))}
    </div>
  );
}

export function FinalCta() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <div className="rounded-2xl bg-navy px-6 py-14 text-center text-white sm:px-12 dark:border dark:border-border dark:bg-surface">
        <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">Start preparing smarter today</h2>
        <p className="mx-auto mt-4 max-w-xl text-white/70 dark:text-muted-foreground">
          Create a free account, take the diagnostic and get your personal study plan in minutes.
        </p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/register">
            Start Free <ArrowRight />
          </Link>
        </Button>
      </div>
    </section>
  );
}
