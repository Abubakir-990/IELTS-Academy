"use client";

import { useState } from "react";
import { ChevronDown, FileText } from "lucide-react";
import { QuestionGroupView, type AnswerState, type ReviewInfo } from "@/components/exam/question-renderers";
import { cn } from "@/lib/utils/cn";
import type { SectionDTO } from "@/types/domain";

export function ReviewSection({
  section,
  answers,
  review,
  transcript,
  onlyMistakes,
}: {
  section: SectionDTO;
  answers: Record<string, AnswerState>;
  review: Record<string, ReviewInfo>;
  transcript: string | null;
  onlyMistakes?: boolean;
}) {
  const [showPassage, setShowPassage] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const groups = onlyMistakes ? section.groups.filter((g) => g.questions.some((q) => !review[q.id]?.correct)) : section.groups;
  const correct = section.groups.flatMap((g) => g.questions).filter((q) => review[q.id]?.correct).length;
  const total = section.groups.flatMap((g) => g.questions).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{section.title}</h3>
        <span className="text-sm tabular-nums text-muted-foreground">{correct}/{total} correct</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {section.passages.length > 0 && (
          <button type="button" onClick={() => setShowPassage((s) => !s)} className="flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted">
            <FileText className="size-3.5" /> {showPassage ? "Hide passage" : "Show passage"}
            <ChevronDown className={cn("size-3.5 transition-transform", showPassage && "rotate-180")} />
          </button>
        )}
        {transcript && (
          <button type="button" onClick={() => setShowTranscript((s) => !s)} className="flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted">
            <FileText className="size-3.5" /> {showTranscript ? "Hide transcript" : "Show transcript"}
            <ChevronDown className={cn("size-3.5 transition-transform", showTranscript && "rotate-180")} />
          </button>
        )}
      </div>
      {showPassage &&
        section.passages.map((p) => (
          <div key={p.id} className="max-h-96 overflow-y-auto rounded-xl border border-border bg-surface p-4 scrollbar-thin">
            <p className="mb-2 font-semibold">{p.title}</p>
            <div className="prose-ia whitespace-pre-line text-sm">{p.body}</div>
          </div>
        ))}
      {showTranscript && transcript && (
        <div className="max-h-96 overflow-y-auto whitespace-pre-line rounded-xl border border-border bg-surface p-4 text-sm leading-relaxed scrollbar-thin">{transcript}</div>
      )}
      {groups.length === 0 ? (
        <p className="rounded-lg bg-success-soft p-3 text-sm">No mistakes in this part. 🎉</p>
      ) : (
        groups.map((g) => (
          <QuestionGroupView key={g.id} group={g} answers={answers} onAnswer={() => {}} onToggleFlag={() => {}} disabled review={review} />
        ))
      )}
    </div>
  );
}
