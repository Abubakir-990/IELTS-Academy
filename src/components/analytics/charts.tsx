"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  type TooltipContentProps,
} from "recharts";
import { Table2, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export const SERIES_COLORS: Record<string, string> = {
  listening: "var(--chart-1)",
  reading: "var(--chart-2)",
  writing: "var(--chart-3)",
  speaking: "var(--chart-4)",
  overall: "var(--foreground)",
};

const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

function TooltipBox({ active, payload, label, unit }: TooltipContentProps<number, string> & { unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-elevated">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: p.color }} aria-hidden />
          <span className="capitalize">{String(p.name)}</span>
          <span className="ml-auto font-medium tabular-nums text-foreground">
            {typeof p.value === "number" ? p.value.toLocaleString() : p.value}
            {unit}
          </span>
        </p>
      ))}
    </div>
  );
}

/** Wraps a chart with a chart/table toggle so data is never colour-only. */
export function ChartFrame({
  title,
  columns,
  rows,
  children,
  className,
}: {
  title: string;
  columns: string[];
  rows: (string | number | null)[][];
  children: React.ReactNode;
  className?: string;
}) {
  const [table, setTable] = useState(false);
  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setTable((t) => !t)}
        className="absolute -top-11 right-0 flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-pressed={table}
        aria-label={table ? `Show ${title} as chart` : `Show ${title} as table`}
      >
        {table ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />}
        {table ? "Chart" : "Table"}
      </button>
      {table ? (
        <div className="max-h-72 overflow-auto rounded-lg border border-border scrollbar-thin">
          <table className="w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                {columns.map((c) => (
                  <th key={c} scope="col" className="px-3 py-2 text-left font-medium capitalize">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-border">
                  {r.map((v, j) => (
                    <td key={j} className="px-3 py-2 tabular-nums text-muted-foreground">{v ?? "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

function Legend({ series }: { series: string[] }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
      {series.map((s) => (
        <li key={s} className="flex items-center gap-1.5 capitalize">
          <span className="h-0.5 w-4 rounded-full" style={{ background: SERIES_COLORS[s] }} aria-hidden />
          {s}
        </li>
      ))}
    </ul>
  );
}

export interface BandPoint {
  label: string;
  [skill: string]: string | number | null;
}

export function BandTrendChart({ data, series, height = 260 }: { data: BandPoint[]; series: string[]; height?: number }) {
  return (
    <ChartFrame
      title="Band trend"
      columns={["date", ...series]}
      rows={data.map((d) => [d.label, ...series.map((s) => (d[s] as number | null) ?? null)])}
    >
      {series.length > 1 && <Legend series={series} />}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis domain={[0, 9]} ticks={[0, 3, 4, 5, 6, 7, 8, 9]} tick={AXIS} tickLine={false} axisLine={false} />
            <Tooltip content={(p) => <TooltipBox {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: "var(--border)" }} />
            {series.map((s) => (
              <Line
                key={s}
                type="monotone"
                dataKey={s}
                name={s}
                stroke={SERIES_COLORS[s]}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)", fill: SERIES_COLORS[s] }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--surface)" }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

export function ActivityBarChart({
  data,
  height = 220,
  unit = " min",
  dataKey = "minutes",
  name = "minutes",
}: {
  data: { label: string; [k: string]: string | number }[];
  height?: number;
  unit?: string;
  dataKey?: string;
  name?: string;
}) {
  return (
    <ChartFrame title={name} columns={["period", name]} rows={data.map((d) => [d.label, d[dataKey] as number])}>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }} barCategoryGap="28%">
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip content={(p) => <TooltipBox {...(p as TooltipContentProps<number, string>)} unit={unit} />} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey={dataKey} name={name} fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

export function AccuracyChart({ data, height }: { data: { label: string; accuracy: number; total: number }[]; height?: number }) {
  const h = height ?? Math.max(140, data.length * 36);
  return (
    <ChartFrame title="Accuracy by question type" columns={["question type", "accuracy %", "answered"]} rows={data.map((d) => [d.label, d.accuracy, d.total])}>
      <div style={{ height: h }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }} barCategoryGap="30%">
            <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={false} unit="%" />
            <YAxis type="category" dataKey="label" tick={AXIS} tickLine={false} axisLine={false} width={150} />
            <Tooltip content={(p) => <TooltipBox {...(p as TooltipContentProps<number, string>)} unit="%" />} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey="accuracy" name="accuracy" fill="var(--chart-1)" radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
