"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { Check, ChevronRight, Clock } from "lucide-react";
import { toast } from "sonner";
import { setTaskStatus } from "@/features/study-plans/actions";
import { cn } from "@/lib/utils/cn";
import type { TaskRow } from "@/features/dashboard/data";

export function TaskList({ tasks, compact }: { tasks: TaskRow[]; compact?: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(tasks, (state, update: { id: string; status: TaskRow["status"] }) =>
    state.map((t) => (t.id === update.id ? { ...t, status: update.status } : t)),
  );
  const [, start] = useTransition();
  const toggle = (t: TaskRow) => {
    const status = t.status === "completed" ? "pending" : "completed";
    start(async () => {
      setOptimistic({ id: t.id, status });
      const res = await setTaskStatus(t.id, status);
      if (res.error) toast.error(res.error);
      else if (status === "completed") toast.success("Task completed · +10 XP");
    });
  };
  return (
    <ul className="space-y-2">
      {optimistic.map((t) => {
        const done = t.status === "completed";
        return (
          <li key={t.id} className={cn("flex items-center gap-3 rounded-lg border border-border p-3 transition-colors", done && "bg-muted/60")}>
            <button
              type="button"
              onClick={() => toggle(t)}
              aria-label={done ? `Mark "${t.title}" as not done` : `Mark "${t.title}" as done`}
              aria-pressed={done}
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                done ? "border-success bg-success text-white" : "border-input hover:border-primary",
              )}
            >
              {done && <Check className="size-3.5" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={cn("truncate text-sm font-medium", done && "text-muted-foreground line-through")}>{t.title}</p>
              {!compact && t.description && <p className="truncate text-xs text-muted-foreground">{t.description}</p>}
            </div>
            <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
              <Clock className="size-3" /> {t.duration_minutes}m
            </span>
            {t.href && (
              <Link href={t.href} className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Open ${t.title}`}>
                <ChevronRight className="size-4" />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
