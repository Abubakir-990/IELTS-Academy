"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Highlighter, StickyNote, Trash2 } from "lucide-react";
import type { PassageDTO } from "@/types/domain";

interface Mark {
  id: string;
  p: number;
  start: number;
  end: number;
  note?: string;
}

function splitParagraphs(body: string) {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = p.match(/^\[([A-Z])\]\s*/);
      return { label: m?.[1] ?? null, text: m ? p.slice(m[0].length) : p };
    });
}

function renderWithMarks(text: string, marks: Mark[], onMarkClick: (m: Mark) => void) {
  if (!marks.length) return text;
  const sorted = [...marks].sort((a, b) => a.start - b.start);
  const out: React.ReactNode[] = [];
  let pos = 0;
  for (const m of sorted) {
    const start = Math.max(m.start, pos);
    if (start >= m.end) continue;
    if (start > pos) out.push(text.slice(pos, start));
    out.push(
      <mark key={m.id} className="hl cursor-pointer" title={m.note ? `Note: ${m.note}` : "Click to remove highlight"} onClick={() => onMarkClick(m)}>
        {text.slice(start, m.end)}
        {m.note && <StickyNote className="ml-0.5 inline size-3 align-super text-warning" aria-label="Has note" />}
      </mark>,
    );
    pos = m.end;
  }
  if (pos < text.length) out.push(text.slice(pos));
  return out;
}

/** Reading passage with highlighting and notes (saved locally per attempt). */
export function PassageView({ passage, storageKey }: { passage: PassageDTO; storageKey: string }) {
  const paragraphs = splitParagraphs(passage.body);
  const containerRef = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<Mark[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? "[]") as Mark[];
    } catch {
      return [];
    }
  });
  const [toolbar, setToolbar] = useState<{ x: number; y: number; p: number; start: number; end: number } | null>(null);
  const [active, setActive] = useState<Mark | null>(null);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(marks));
  }, [marks, storageKey]);

  const onMouseUp = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !containerRef.current) return setToolbar(null);
    const range = sel.getRangeAt(0);
    const startP = (range.startContainer.parentElement?.closest("[data-pi]") as HTMLElement | null);
    const endP = (range.endContainer.parentElement?.closest("[data-pi]") as HTMLElement | null);
    if (!startP || startP !== endP) return setToolbar(null); // single paragraph only
    const pre = document.createRange();
    pre.selectNodeContents(startP);
    pre.setEnd(range.startContainer, range.startOffset);
    const start = pre.toString().length;
    const end = start + range.toString().length;
    if (end - start < 1) return setToolbar(null);
    const rect = range.getBoundingClientRect();
    const box = containerRef.current.getBoundingClientRect();
    setToolbar({ x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + containerRef.current.scrollTop - 44, p: Number(startP.dataset.pi), start, end });
  }, []);

  const addMark = (withNote: boolean) => {
    if (!toolbar) return;
    const note = withNote ? window.prompt("Add a note")?.slice(0, 300) : undefined;
    if (withNote && !note) return;
    setMarks((m) => [...m.filter((x) => !(x.p === toolbar.p && x.start < toolbar.end && x.end > toolbar.start)), { id: crypto.randomUUID(), p: toolbar.p, start: toolbar.start, end: toolbar.end, note }]);
    setToolbar(null);
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div ref={containerRef} className="relative" onMouseUp={onMouseUp} onTouchEnd={() => setTimeout(onMouseUp, 50)}>
      <h2 className="text-xl font-semibold tracking-tight">{passage.title}</h2>
      {passage.subtitle && <p className="mt-1 text-sm italic text-muted-foreground">{passage.subtitle}</p>}
      <div className="prose-ia mt-5 select-text">
        {paragraphs.map((para, i) => (
          <p key={i} className="flex gap-3">
            {para.label && <span className="w-5 shrink-0 font-semibold text-foreground">{para.label}</span>}
            <span data-pi={i}>{renderWithMarks(para.text, marks.filter((m) => m.p === i), setActive)}</span>
          </p>
        ))}
      </div>
      {toolbar && (
        <div className="absolute z-10 flex -translate-x-1/2 gap-1 rounded-lg border border-border bg-surface p-1 shadow-elevated" style={{ left: toolbar.x, top: toolbar.y }}>
          <button type="button" onClick={() => addMark(false)} className="flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-muted">
            <Highlighter className="size-3.5" /> Highlight
          </button>
          <button type="button" onClick={() => addMark(true)} className="flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-muted">
            <StickyNote className="size-3.5" /> Note
          </button>
        </div>
      )}
      {active && (
        <div className="sticky bottom-2 z-10 mt-4 flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3 text-sm shadow-elevated">
          <p className="min-w-0 truncate">{active.note ? <><strong>Note:</strong> {active.note}</> : "Highlighted text"}</p>
          <div className="flex shrink-0 gap-1">
            <button type="button" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-danger hover:bg-danger-soft" onClick={() => { setMarks((m) => m.filter((x) => x.id !== active.id)); setActive(null); }}>
              <Trash2 className="size-3.5" /> Remove
            </button>
            <button type="button" className="rounded px-2 py-1 text-xs hover:bg-muted" onClick={() => setActive(null)}>Close</button>
          </div>
        </div>
      )}
      {marks.some((m) => m.note) && (
        <div className="mt-6 rounded-lg border border-border bg-surface-2/50 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">My notes</p>
          <ul className="space-y-1 text-sm">
            {marks.filter((m) => m.note).map((m) => (
              <li key={m.id}>
                <span className="text-muted-foreground">“{paragraphs[m.p]?.text.slice(m.start, m.end).slice(0, 60)}”</span> — {m.note}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
