import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Minimal, safe Markdown renderer for AI replies. It builds React elements
 * (never raw HTML), so model output cannot inject markup or scripts.
 * Supports headings, paragraphs, bullet/numbered lists, block quotes, fenced
 * code, tables, **bold**, *italic*, `code` and horizontal rules.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  return <div className={cn("prose-ia space-y-3 text-[15px] leading-relaxed", className)}>{renderBlocks(text)}</div>;
}

function renderInline(text: string, keyBase = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyBase}-${k++}`;
    if (tok.startsWith("**") || tok.startsWith("__")) out.push(<strong key={key}>{renderInline(tok.slice(2, -2), key)}</strong>);
    else if (tok.startsWith("`")) out.push(<code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">{tok.slice(1, -1)}</code>);
    else out.push(<em key={key}>{renderInline(tok.slice(1, -1), key)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const isTableRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

function renderBlocks(src: string): ReactNode[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i++;
      continue;
    }
    // Fenced code
    if (line.trim().startsWith("```")) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith("```")) body.push(lines[i++]!);
      i++;
      blocks.push(<pre key={key++} className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-sm"><code>{body.join("\n")}</code></pre>);
      continue;
    }
    // Heading
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1]!.length;
      const cls = level <= 2 ? "text-lg font-semibold" : "text-base font-semibold";
      blocks.push(<p key={key++} role="heading" aria-level={Math.min(level + 1, 6)} className={cls}>{renderInline(h[2]!)}</p>);
      i++;
      continue;
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) {
      blocks.push(<hr key={key++} className="border-border" />);
      i++;
      continue;
    }
    // Table
    if (isTableRow(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1]!)) {
      const header = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i]!)) rows.push(cells(lines[i++]!));
      blocks.push(
        <div key={key++} className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-surface-2"><tr>{header.map((c, j) => <th key={j} className="px-3 py-2 text-left font-semibold">{renderInline(c)}</th>)}</tr></thead>
            <tbody>{rows.map((r, ri) => <tr key={ri} className="border-t border-border">{r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{renderInline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    // Lists
    const bullet = /^\s*[-*•]\s+/;
    const numbered = /^\s*\d+[.)]\s+/;
    if (bullet.test(line) || numbered.test(line)) {
      const ordered = numbered.test(line);
      const re = ordered ? numbered : bullet;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i]!)) {
        let item = lines[i]!.replace(re, "");
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]!) && !bullet.test(lines[i]!) && !numbered.test(lines[i]!)) item += ` ${lines[i++]!.trim()}`;
        items.push(item);
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List key={key++} className={cn("space-y-1 pl-5", ordered ? "list-decimal" : "list-disc")}>
          {items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}
        </List>,
      );
      continue;
    }
    // Quote
    if (line.startsWith(">")) {
      const body: string[] = [];
      while (i < lines.length && lines[i]!.startsWith(">")) body.push(lines[i++]!.replace(/^>\s?/, ""));
      blocks.push(<blockquote key={key++} className="border-l-2 border-primary/50 pl-3 text-muted-foreground">{renderInline(body.join(" "))}</blockquote>);
      continue;
    }
    // Paragraph
    const para: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^(#{1,4}\s|```|\s*[-*•]\s|\s*\d+[.)]\s|>)/.test(lines[i]!) && !isTableRow(lines[i]!)) para.push(lines[i++]!);
    if (para.length === 0) {
      // Fallback for unmatched markup: render the raw line as text.
      para.push(lines[i++]!);
    }
    blocks.push(
      <p key={key++}>
        {para.map((p, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            {renderInline(p, `p${j}`)}
          </Fragment>
        ))}
      </p>,
    );
  }
  return blocks;
}
