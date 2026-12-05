"use client";

import { Fragment } from "react";
import { Check, Flag, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { QuestionDTO, QuestionGroupDTO } from "@/types/domain";

export interface AnswerState {
  answer: string | null;
  flagged: boolean;
}

export interface ReviewInfo {
  correct: boolean;
  answers: string[];
  explanation: string | null;
}

interface RendererProps {
  group: QuestionGroupDTO;
  answers: Record<string, AnswerState>;
  onAnswer: (questionId: string, value: string | null) => void;
  onToggleFlag: (questionId: string) => void;
  disabled?: boolean;
  review?: Record<string, ReviewInfo>;
}

const TFNG = ["TRUE", "FALSE", "NOT GIVEN"];
const YNNG = ["YES", "NO", "NOT GIVEN"];

function QuestionNumber({ n, flagged, onFlag, disabled }: { n: number; flagged: boolean; onFlag: () => void; disabled?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex min-w-7 items-center justify-center rounded-md bg-navy px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white dark:bg-surface-2">
        {n}
      </span>
      {!disabled && (
        <button
          type="button"
          onClick={onFlag}
          aria-pressed={flagged}
          aria-label={flagged ? `Unflag question ${n}` : `Flag question ${n} for review`}
          className={cn("rounded p-1 transition-colors", flagged ? "text-warning" : "text-muted-foreground/50 hover:text-muted-foreground")}
        >
          <Flag className="size-3.5" fill={flagged ? "currentColor" : "none"} />
        </button>
      )}
    </span>
  );
}

function ReviewNote({ info }: { info?: ReviewInfo }) {
  if (!info) return null;
  return (
    <div className={cn("mt-2 rounded-lg border px-3 py-2 text-sm", info.correct ? "border-success/30 bg-success-soft" : "border-danger/30 bg-danger-soft")}>
      <p className="flex items-center gap-1.5 font-medium">
        {info.correct ? <Check className="size-4 text-success" /> : <X className="size-4 text-danger" />}
        {info.correct ? "Correct" : `Correct answer: ${info.answers.join(" / ")}`}
      </p>
      {info.explanation && <p className="mt-1 text-muted-foreground">{info.explanation}</p>}
    </div>
  );
}

function InlineInput({
  q,
  state,
  onAnswer,
  disabled,
  review,
  className,
}: {
  q: QuestionDTO;
  state?: AnswerState;
  onAnswer: RendererProps["onAnswer"];
  disabled?: boolean;
  review?: ReviewInfo;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1 align-baseline", className)} id={`q-${q.number}`}>
      <span className="text-xs font-semibold tabular-nums text-muted-foreground">{q.number}</span>
      <input
        type="text"
        value={state?.answer ?? ""}
        onChange={(e) => onAnswer(q.id, e.target.value || null)}
        disabled={disabled}
        aria-label={`Answer for question ${q.number}`}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className={cn(
          "h-8 w-36 rounded-md border bg-surface px-2 text-sm shadow-xs outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-40",
          review ? (review.correct ? "border-success" : "border-danger") : "border-input",
        )}
      />
      {review && !review.correct && <span className="text-xs font-medium text-success">({review.answers[0]})</span>}
    </span>
  );
}

/** Renders text containing {{n}} gaps with inline inputs. */
function Template({ text, group, ...rest }: { text: string } & RendererProps) {
  const byNumber = new Map(group.questions.map((q) => [q.number, q]));
  const lines = text.split("\n");
  return (
    <div className="space-y-2 text-[15px] leading-9">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-2" />;
        const isHeading = trimmed.startsWith("# ");
        const isBullet = trimmed.startsWith("- ");
        const content = trimmed.replace(/^(# |- )/, "");
        const parts = content.split(/(\{\{\d+\}\})/g);
        const rendered = parts.map((part, j) => {
          const m = part.match(/^\{\{(\d+)\}\}$/);
          if (!m) return <Fragment key={j}>{part}</Fragment>;
          const q = byNumber.get(Number(m[1]));
          if (!q) return <Fragment key={j}>____</Fragment>;
          return <InlineInput key={j} q={q} state={rest.answers[q.id]} onAnswer={rest.onAnswer} disabled={rest.disabled} review={rest.review?.[q.id]} />;
        });
        if (isHeading) return <p key={i} className="pt-1 font-semibold">{rendered}</p>;
        if (isBullet) return <p key={i} className="flex gap-2"><span className="text-muted-foreground">•</span><span>{rendered}</span></p>;
        return <p key={i}>{rendered}</p>;
      })}
    </div>
  );
}

function OptionsBox({ group, heading = group.context.title }: { group: QuestionGroupDTO; heading?: string }) {
  if (!group.options.length) return null;
  return (
    <div className="rounded-lg border border-border bg-surface-2/60 p-3">
      {heading && <p className="mb-2 text-sm font-semibold">{heading}</p>}
      <ul className="space-y-1 text-sm">
        {group.options.map((o) => (
          <li key={o.key} className="flex gap-2">
            <span className="w-6 shrink-0 font-semibold">{o.key}</span>
            <span>{o.content}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChoiceRadios({ q, choices, state, onAnswer, disabled, review }: { q: QuestionDTO; choices: { key: string; label: string }[]; state?: AnswerState; onAnswer: RendererProps["onAnswer"]; disabled?: boolean; review?: ReviewInfo }) {
  return (
    <div className="grid gap-1.5" role="radiogroup" aria-label={`Question ${q.number}`}>
      {choices.map((c) => {
        const selected = state?.answer === c.key;
        const isKey = review?.answers.some((a) => a.toUpperCase() === c.key.toUpperCase());
        return (
          <label
            key={c.key}
            className={cn(
              "flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors",
              selected ? "border-primary bg-primary-soft" : "border-border hover:bg-muted",
              review && isKey && "border-success bg-success-soft",
              review && selected && !isKey && "border-danger bg-danger-soft",
              disabled && "cursor-default",
            )}
          >
            <input
              type="radio"
              name={`q-${q.id}`}
              value={c.key}
              checked={selected}
              disabled={disabled}
              onChange={() => onAnswer(q.id, c.key)}
              className="mt-0.5 size-4 accent-[var(--primary)]"
            />
            <span>{c.label}</span>
          </label>
        );
      })}
    </div>
  );
}

export function QuestionGroupView(props: RendererProps) {
  const { group, answers, onAnswer, onToggleFlag, disabled, review } = props;
  const ctx = group.context;
  const t = group.type;
  const first = group.questions[0]?.number;
  const last = group.questions[group.questions.length - 1]?.number;

  const header = (
    <div className="space-y-1">
      <p className="text-sm font-semibold">Questions {first === last ? first : `${first}–${last}`}</p>
      <p className="whitespace-pre-line text-sm text-muted-foreground">{group.instructions}</p>
      {ctx.word_limit && <p className="text-sm font-semibold">Write {ctx.word_limit} for each answer.</p>}
    </div>
  );

  const flagFor = (q: QuestionDTO) => (
    <QuestionNumber n={q.number} flagged={!!answers[q.id]?.flagged} onFlag={() => onToggleFlag(q.id)} disabled={disabled} />
  );

  let body: React.ReactNode;
  if (t === "multiple_choice") {
    body = (
      <div className="space-y-5">
        {group.questions.map((q) => (
          <div key={q.id} id={`q-${q.number}`} className="scroll-mt-24 space-y-2">
            <div className="flex items-start gap-2">
              {flagFor(q)}
              <p className="pt-0.5 text-[15px]">{q.prompt}</p>
            </div>
            <ChoiceRadios q={q} choices={q.options.map((o) => ({ key: o.key, label: `${o.key}  ${o.content}` }))} state={answers[q.id]} onAnswer={onAnswer} disabled={disabled} review={review?.[q.id]} />
            <ReviewNote info={review?.[q.id]} />
          </div>
        ))}
      </div>
    );
  } else if (t === "multiple_choice_multi") {
    const selected = group.questions.map((q) => answers[q.id]?.answer).filter(Boolean) as string[];
    const max = ctx.choose ?? group.questions.length;
    const toggle = (key: string) => {
      const set = selected.includes(key) ? selected.filter((k) => k !== key) : selected.length < max ? [...selected, key] : selected;
      const sorted = [...set].sort();
      group.questions.forEach((q, i) => onAnswer(q.id, sorted[i] ?? null));
    };
    const keyInfo = review ? review[group.questions[0]!.id] : undefined;
    body = (
      <div className="space-y-3" id={`q-${first}`}>
        <div className="flex flex-wrap items-center gap-2">
          {group.questions.map((q) => <Fragment key={q.id}>{flagFor(q)}</Fragment>)}
          {ctx.title && <p className="text-[15px]">{ctx.title}</p>}
        </div>
        <div className="grid gap-1.5">
          {group.options.map((o) => {
            const on = selected.includes(o.key);
            const isKey = keyInfo?.answers.includes(o.key);
            return (
              <label
                key={o.key}
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-sm",
                  on ? "border-primary bg-primary-soft" : "border-border hover:bg-muted",
                  review && isKey && "border-success bg-success-soft",
                  review && on && !isKey && "border-danger bg-danger-soft",
                )}
              >
                <input type="checkbox" checked={on} disabled={disabled || (!on && selected.length >= max)} onChange={() => toggle(o.key)} className="mt-0.5 size-4 accent-[var(--primary)]" />
                <span><strong className="mr-1.5">{o.key}</strong>{o.content}</span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">Selected {selected.length} of {max}</p>
        {review && group.questions.map((q) => review[q.id]).filter(Boolean).length > 0 && (
          <ReviewNote info={{ correct: group.questions.every((q) => review[q.id]?.correct), answers: keyInfo?.answers ?? [], explanation: keyInfo?.explanation ?? null }} />
        )}
      </div>
    );
  } else if (t === "true_false_not_given" || t === "yes_no_not_given") {
    const choices = (t === "true_false_not_given" ? TFNG : YNNG).map((c) => ({ key: c, label: c }));
    body = (
      <div className="space-y-5">
        {group.questions.map((q) => (
          <div key={q.id} id={`q-${q.number}`} className="scroll-mt-24 space-y-2">
            <div className="flex items-start gap-2">
              {flagFor(q)}
              <p className="pt-0.5 text-[15px]">{q.prompt}</p>
            </div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Question ${q.number}`}>
              {choices.map((c) => {
                const sel = answers[q.id]?.answer === c.key;
                const isKey = review?.[q.id]?.answers.some((a) => a.toUpperCase() === c.key);
                return (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={sel}
                    disabled={disabled}
                    onClick={() => onAnswer(q.id, sel ? null : c.key)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                      sel ? "border-primary bg-primary text-white" : "border-border hover:bg-muted",
                      review && isKey && "border-success bg-success text-white",
                      review && sel && !isKey && "border-danger bg-danger text-white",
                    )}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
            <ReviewNote info={review?.[q.id]} />
          </div>
        ))}
      </div>
    );
  } else if (["matching", "matching_headings", "matching_information", "matching_features", "matching_sentence_endings", "map_labelling", "plan_labelling"].includes(t)) {
    body = (
      <div className="space-y-4">
        {ctx.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ctx.image_url} alt={ctx.title ?? "Diagram for these questions"} className="w-full max-w-xl rounded-lg border border-border bg-white" />
        )}
        <OptionsBox group={group} />
        <div className="space-y-3">
          {group.questions.map((q) => (
            <div key={q.id} id={`q-${q.number}`} className="scroll-mt-24">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-start gap-2">
                  {flagFor(q)}
                  <p className="pt-0.5 text-[15px]">{q.prompt}</p>
                </div>
                <select
                  value={answers[q.id]?.answer ?? ""}
                  onChange={(e) => onAnswer(q.id, e.target.value || null)}
                  disabled={disabled}
                  aria-label={`Answer for question ${q.number}`}
                  className={cn(
                    "h-9 w-full rounded-md border bg-surface px-2 text-sm sm:w-28",
                    review?.[q.id] ? (review[q.id]!.correct ? "border-success" : "border-danger") : "border-input",
                  )}
                >
                  <option value="">—</option>
                  {group.options.map((o) => (
                    <option key={o.key} value={o.key}>{o.key}</option>
                  ))}
                </select>
              </div>
              <ReviewNote info={review?.[q.id]} />
            </div>
          ))}
        </div>
      </div>
    );
  } else if (t === "table_completion" && ctx.table) {
    body = (
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-surface-2">
            <tr>{ctx.table.headers.map((h, i) => <th key={i} className="border-b border-border px-3 py-2 text-left font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {ctx.table.rows.map((row, i) => (
              <tr key={i} className="border-b border-border last:border-0">
                {row.map((cell, j) => (
                  <td key={j} className="px-3 py-2 align-top">
                    <Template text={cell} {...props} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  } else if (t === "flow_chart_completion" && ctx.steps) {
    body = (
      <ol className="space-y-2">
        {ctx.steps.map((s, i) => (
          <li key={i} className="flex flex-col items-center">
            <div className="w-full rounded-lg border border-border bg-surface px-4 py-2">
              <Template text={s} {...props} />
            </div>
            {i < ctx.steps!.length - 1 && <span className="text-muted-foreground" aria-hidden>↓</span>}
          </li>
        ))}
      </ol>
    );
  } else if (ctx.template) {
    body = (
      <div className="space-y-3">
        {ctx.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ctx.image_url} alt={ctx.title ?? "Diagram"} className="w-full max-w-xl rounded-lg border border-border bg-white" />
        )}
        <OptionsBox group={group} heading="Word list" />
        <div className="rounded-lg border border-border bg-surface p-4">
          {ctx.title && <p className="mb-2 text-center font-semibold">{ctx.title}</p>}
          <Template text={ctx.template} {...props} />
        </div>
        {review && group.questions.some((q) => review[q.id]?.explanation) && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {group.questions.filter((q) => review[q.id]?.explanation).map((q) => (
              <li key={q.id}><strong className="text-foreground">{q.number}.</strong> {review[q.id]!.explanation}</li>
            ))}
          </ul>
        )}
      </div>
    );
  } else {
    // sentence_completion / short_answer / diagram_labelling without a template.
    body = (
      <div className="space-y-4">
        {ctx.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ctx.image_url} alt={ctx.title ?? "Diagram"} className="w-full max-w-xl rounded-lg border border-border bg-white" />
        )}
        {group.questions.map((q) => (
          <div key={q.id} className="scroll-mt-24 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {flagFor(q)}
              <p className="text-[15px]">{q.prompt}</p>
            </div>
            <InlineInput q={q} state={answers[q.id]} onAnswer={onAnswer} disabled={disabled} review={review?.[q.id]} className="[&>span:first-child]:hidden" />
            {review?.[q.id]?.explanation && <p className="text-sm text-muted-foreground">{review[q.id]!.explanation}</p>}
          </div>
        ))}
      </div>
    );
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-5" aria-label={`Questions ${first} to ${last}`}>
      {header}
      {body}
    </section>
  );
}
