import type { Metadata } from "next";
import Link from "next/link";
import { Mic, MessagesSquare, Presentation, Sparkles } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/server-env";
import { limitFor, usageFor } from "@/lib/quota";
import { StartSpeakingButton } from "@/components/speaking/start-speaking-button";
import { Card } from "@/components/ui/card";
import { Alert, Badge, PageHeader } from "@/components/ui/misc";
import { formatBand, formatDate } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Speaking" };

const STATUS: Record<string, { label: string; variant: "neutral" | "warning" | "success" | "danger" }> = {
  in_progress: { label: "In progress", variant: "neutral" },
  completed: { label: "Completed", variant: "neutral" },
  evaluating: { label: "Evaluating", variant: "warning" },
  evaluated: { label: "Evaluated", variant: "success" },
  failed: { label: "Evaluation failed", variant: "danger" },
};
const MODE: Record<string, string> = { full: "Full test", part1: "Part 1", part2: "Part 2", part3: "Part 3" };
const PART_CARDS = [
  { n: 1, name: "Introduction", time: "4–5 min", icon: MessagesSquare, accent: "from-sky-500 to-indigo-500", description: "Five short questions about familiar topics like home, work, study and hobbies." },
  { n: 2, name: "Long turn", time: "3–4 min", icon: Presentation, accent: "from-fuchsia-500 to-rose-500", description: "A cue card, one minute to prepare, then speak for up to two minutes." },
  { n: 3, name: "Discussion", time: "4–5 min", icon: Sparkles, accent: "from-amber-500 to-orange-600", description: "Abstract questions with follow-ups based on what you say." },
] as const;

export default async function SpeakingPage() {
  const viewer = await requireOnboardedViewer();
  const supabase = await createClient();
  const [{ data: topics }, { data: sessions }, used] = await Promise.all([
    supabase.from("speaking_topics").select("id, part, topic, cue_card").eq("status", "published").order("part").order("topic"),
    supabase
      .from("speaking_sessions")
      .select("id, mode, status, created_at, attempt_id, speaking_evaluations(overall_band)")
      .eq("user_id", viewer.user.id)
      .neq("status", "abandoned")
      .order("created_at", { ascending: false })
      .limit(15),
    usageFor(viewer.user.id, "speaking"),
  ]);
  const limit = limitFor(viewer.plan, "speaking");
  const aiConfigured = isAiConfigured();
  const part1 = (topics ?? []).filter((t) => t.part === 1);
  const part2 = (topics ?? []).filter((t) => t.part === 2);
  const part3 = (topics ?? []).filter((t) => t.part === 3);
  const out = used >= limit;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Speaking"
        title="Speaking practice"
        description="Talk with an AI examiner that asks follow-up questions, then get band estimates for fluency, vocabulary, grammar and pronunciation. Accent is never penalised."
      />
      {!aiConfigured && (
        <Alert variant="warning" title="AI examiner unavailable">
          AI isn&apos;t configured on this server. You can still practise with questions from our bank and listen back to your recordings, but there will be no transcription or band estimate.
        </Alert>
      )}
      {out && <Alert variant="info" title="Daily limit reached">You&apos;ve completed {used} of {limit} speaking sessions included in your plan today. Come back tomorrow, or see plans for more.</Alert>}

      <Card className="flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white"><Mic className="size-5" /></span>
          <div>
            <h2 className="text-lg font-semibold">Full speaking test</h2>
            <p className="text-sm text-muted-foreground">Parts 1, 2 and 3 in sequence, about 11–14 minutes. The closest experience to the real interview.</p>
          </div>
        </div>
        <StartSpeakingButton mode="full" label="Start full test" size="lg" disabled={out} />
      </Card>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Practise one part — get a band for it</h2>
            <p className="text-sm text-muted-foreground">Short on time? Do just Part 1, 2 or 3 and get an estimated band for that part with full feedback.</p>
          </div>
          <Badge variant="neutral">{Math.max(0, limit - used)} of {limit} evaluations left today</Badge>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {PART_CARDS.map((part) => {
            const topics = part.n === 1 ? part1 : part.n === 2 ? part2 : part3;
            const Icon = part.icon;
            return (
              <Card key={part.n} className="relative flex flex-col overflow-hidden p-5">
                <span aria-hidden className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${part.accent}`} />
                <div className="flex items-start justify-between gap-3">
                  <span className={`flex size-10 items-center justify-center rounded-xl bg-gradient-to-br text-white ${part.accent}`}><Icon className="size-5" /></span>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">{part.time}</span>
                </div>
                <h3 className="mt-3 font-semibold">Part {part.n} · {part.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{part.description}</p>
                <StartSpeakingButton mode={`part${part.n}` as "part1" | "part2" | "part3"} label="Random topic · get my band" className="mt-4 w-full" disabled={out || topics.length === 0} />
                <details className="group mt-3">
                  <summary className="cursor-pointer list-none text-sm font-medium text-primary hover:underline">Or choose a topic ({topics.length})</summary>
                  {part.n === 2 ? (
                    <ul className="mt-3 space-y-2">
                      {topics.map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm">
                          <span>{(t.cue_card as { task?: string } | null)?.task ?? t.topic}</span>
                          <StartSpeakingButton mode="part2" topicId={t.id} label="Start" size="sm" variant="ghost" disabled={out} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {topics.map((t) => (
                        <StartSpeakingButton key={t.id} mode={`part${part.n}` as "part1" | "part3"} topicId={t.id} label={t.topic} size="sm" variant="secondary" disabled={out} />
                      ))}
                    </div>
                  )}
                </details>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Your sessions</h2>
        {!sessions?.length ? (
          <p className="text-sm text-muted-foreground">No sessions yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-surface-2 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Session</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Band</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => {
                  const ev = (Array.isArray(s.speaking_evaluations) ? s.speaking_evaluations[0] : s.speaking_evaluations) as { overall_band: number } | null;
                  const st = STATUS[s.status] ?? { label: s.status, variant: "neutral" as const };
                  return (
                    <tr key={s.id} className="border-t border-border">
                      <td className="px-4 py-2.5">{MODE[s.mode] ?? s.mode}{s.attempt_id && <span className="ml-2 text-xs text-muted-foreground">(mock exam)</span>}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{formatDate(s.created_at)}</td>
                      <td className="px-4 py-2.5"><Badge variant={st.variant}>{st.label}</Badge></td>
                      <td className="px-4 py-2.5 font-medium tabular-nums">{ev ? formatBand(Number(ev.overall_band)) : "—"}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Link href={`/dashboard/speaking/session/${s.id}`} className="text-primary hover:underline">{s.status === "in_progress" ? "Resume" : "View"}</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
