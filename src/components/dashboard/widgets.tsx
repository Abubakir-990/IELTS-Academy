import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Headphones, Mic, Minus, PenLine } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/misc";
import { cn } from "@/lib/utils/cn";
import { formatBand } from "@/lib/utils/format";
import type { Skill } from "@/types/domain";

export const SKILL_META: Record<Skill, { label: string; icon: typeof Headphones; color: string; bg: string; next: { label: string; href: string } }> = {
  listening: { label: "Listening", icon: Headphones, color: "text-chart-1", bg: "bg-chart-1", next: { label: "Start a listening test", href: "/dashboard/listening" } },
  reading: { label: "Reading", icon: BookOpen, color: "text-chart-2", bg: "bg-chart-2", next: { label: "Practise a reading passage", href: "/dashboard/reading" } },
  writing: { label: "Writing", icon: PenLine, color: "text-chart-3", bg: "bg-chart-3", next: { label: "Write a Task 2 essay", href: "/dashboard/writing?task=2" } },
  speaking: { label: "Speaking", icon: Mic, color: "text-chart-4", bg: "bg-chart-4", next: { label: "Talk to the AI examiner", href: "/dashboard/speaking" } },
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  children,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  children?: React.ReactNode;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        {Icon && <Icon className="size-4 text-muted-foreground" />}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight sm:text-[28px]">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {children}
    </Card>
  );
}

export function Trend({ current, previous }: { current: number | null; previous: number | null }) {
  if (current === null || previous === null) return <span className="text-xs text-muted-foreground">No previous result</span>;
  const diff = current - previous;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", diff > 0 ? "text-success" : diff < 0 ? "text-danger" : "text-muted-foreground")}>
      <Icon className="size-3.5" aria-hidden />
      {diff === 0 ? "No change" : `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`}
      <span className="font-normal text-muted-foreground"> vs previous {formatBand(previous)}</span>
    </span>
  );
}

export function SkillCard({ skill, current, previous, target }: { skill: Skill; current: number | null; previous: number | null; target: number | null }) {
  const meta = SKILL_META[skill];
  const t = target ?? 9;
  return (
    <Card className="flex flex-col p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <span className={cn("flex size-8 items-center justify-center rounded-lg bg-muted", meta.color)}>
          <meta.icon className="size-4" />
        </span>
        <p className="font-medium">{meta.label}</p>
      </div>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <p className="text-3xl font-semibold tabular-nums">{formatBand(current)}</p>
          <p className="text-xs text-muted-foreground">{current === null ? "Not assessed yet" : "Latest estimate"}</p>
        </div>
        <p className="text-xs text-muted-foreground">Target {formatBand(target)}</p>
      </div>
      <ProgressBar value={current ?? 0} max={t} className="mt-3" indicatorClassName={meta.bg} label={`${meta.label} progress to target`} />
      <div className="mt-2 min-h-4">
        <Trend current={current} previous={previous} />
      </div>
      <Link href={meta.next.href} className="mt-4 flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm transition-colors hover:bg-primary-soft hover:text-primary">
        {meta.next.label}
        <ArrowRight className="size-4" />
      </Link>
    </Card>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col", className)}>
      <div className="flex items-start justify-between gap-3 p-5 pb-3 sm:px-6">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="flex-1 px-5 pb-5 sm:px-6 sm:pb-6">{children}</div>
    </Card>
  );
}
