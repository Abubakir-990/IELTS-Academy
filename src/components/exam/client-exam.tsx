"use client";

import { useSyncExternalStore } from "react";
import { Loader2 } from "lucide-react";
import { ExamRunner, type ExamRunnerProps } from "@/components/exam/exam-runner";

const subscribe = () => () => {};

/** The exam UI restores local backups (answers, highlights) — render it on the client only. */
export function ClientExam(props: ExamRunnerProps) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  if (!mounted) {
    return (
      <div className="flex h-dvh items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Preparing your test…
      </div>
    );
  }
  return <ExamRunner {...props} />;
}
