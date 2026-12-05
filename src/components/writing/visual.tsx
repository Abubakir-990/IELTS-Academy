"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type { WritingVisual } from "@/types/domain";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

/** Renders original Task 1 data as a chart, table, process or map. */
export function WritingVisualView({ visual }: { visual: WritingVisual }) {
  return (
    <figure className="rounded-xl border border-border bg-surface p-4">
      <figcaption className="mb-3 text-center text-sm font-semibold">{visual.title}</figcaption>
      {(visual.kind === "line" || visual.kind === "bar") && (() => {
        const data = visual.categories.map((c, i) => Object.fromEntries([["category", c], ...visual.series.map((s) => [s.name, s.values[i]])]));
        const Chart = visual.kind === "line" ? LineChart : BarChart;
        return (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <Chart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="category" tick={AXIS} tickLine={false} axisLine={false} label={visual.xLabel ? { value: visual.xLabel, position: "insideBottom", offset: -2, fontSize: 11 } : undefined} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} unit={visual.unit} width={56} />
                <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {visual.series.map((s, i) =>
                  visual.kind === "line" ? (
                    <Line key={s.name} type="monotone" dataKey={s.name} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 4 }} isAnimationActive={false} />
                  ) : (
                    <Bar key={s.name} dataKey={s.name} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  ),
                )}
              </Chart>
            </ResponsiveContainer>
            {visual.yLabel && <p className="text-center text-xs text-muted-foreground">{visual.yLabel}</p>}
          </div>
        );
      })()}
      {visual.kind === "pie" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {visual.charts.map((c) => (
            <div key={c.label}>
              <p className="text-center text-sm font-medium">{c.label}</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={c.slices} dataKey="value" nameKey="name" outerRadius="75%" stroke="var(--surface)" strokeWidth={2} label={({ value }) => `${value}${visual.unit ?? "%"}`} isAnimationActive={false}>
                      {c.slices.map((s, i) => <Cell key={s.name} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
        </div>
      )}
      {visual.kind === "table" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="bg-surface-2">
              <tr>{visual.headers.map((h) => <th key={h} className="border border-border px-3 py-2 text-left font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {visual.rows.map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j} className="border border-border px-3 py-2 tabular-nums">{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {visual.kind === "process" && (
        <ol className="flex flex-col items-center gap-1">
          {visual.steps.map((s, i) => (
            <li key={i} className="flex w-full max-w-md flex-col items-center">
              <div className="w-full rounded-lg border border-border bg-surface-2/60 px-4 py-2.5 text-center text-sm">
                <span className="mr-2 font-semibold text-primary">{i + 1}</span>{s}
              </div>
              {i < visual.steps.length - 1 && <span className="text-muted-foreground" aria-hidden>↓</span>}
            </li>
          ))}
        </ol>
      )}
      {visual.kind === "map" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {visual.panels.map((panel) => (
            <div key={panel.label}>
              <p className="mb-1 text-center text-sm font-medium">{panel.label}</p>
              <svg viewBox="0 0 100 100" className="w-full rounded-lg border border-border bg-[#f4f1e8] dark:bg-[#1f2533]" role="img" aria-label={`Map: ${panel.label}`}>
                {panel.features.map((f, i) => {
                  const fill = { building: "#cbd5e1", green: "#a7d7a0", water: "#93c5fd", road: "#9ca3af", parking: "#e5e7eb" }[f.type];
                  return (
                    <g key={i}>
                      <rect x={f.x} y={f.y} width={f.w} height={f.h} fill={fill} stroke="#64748b" strokeWidth={0.3} rx={f.type === "road" ? 0 : 1} />
                      {f.type !== "road" && (
                        <text x={f.x + f.w / 2} y={f.y + f.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={3.2} fill="#0f172a">
                          {f.name}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          ))}
        </div>
      )}
    </figure>
  );
}
