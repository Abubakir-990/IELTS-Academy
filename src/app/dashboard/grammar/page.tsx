import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, GraduationCap } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Grammar" };

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export default async function GrammarPage() {
  const viewer = await requireOnboardedViewer();
  const supabase = await createClient();
  const [{ data: lessons }, { data: attempts }] = await Promise.all([
    supabase.from("grammar_lessons").select("id, slug, title, topic, level, summary").eq("status", "published").order("sort_order"),
    supabase.from("grammar_attempts").select("lesson_id, score, total").eq("user_id", viewer.user.id),
  ]);
  const best = new Map<string, { score: number; total: number }>();
  for (const a of attempts ?? []) {
    const cur = best.get(a.lesson_id);
    if (!cur || a.score / a.total > cur.score / cur.total) best.set(a.lesson_id, { score: a.score, total: a.total });
  }
  const done = [...best.values()].length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Grammar"
        title="Grammar lab"
        description={`Short lessons on the grammar that matters most for IELTS Writing and Speaking, each with a quiz and AI explanations of your mistakes. ${done} of ${lessons?.length ?? 0} lessons practised.`}
      />
      {!lessons?.length ? (
        <EmptyState icon={GraduationCap} title="No lessons yet" description="Grammar lessons will appear here when they're published." />
      ) : (
        LEVELS.filter((l) => lessons.some((x) => x.level === l)).map((level) => (
          <section key={level} className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground">Level {level}</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {lessons.filter((x) => x.level === level).map((l) => {
                const b = best.get(l.id);
                return (
                  <Link key={l.id} href={`/dashboard/grammar/${l.slug}`} className="group">
                    <Card className="flex h-full flex-col p-5 transition-colors group-hover:border-primary/50">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="neutral">{l.topic}</Badge>
                        {b && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <CheckCircle2 className={b.score === b.total ? "size-3.5 text-success" : "size-3.5"} /> Best {b.score}/{b.total}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-3 font-semibold group-hover:text-primary">{l.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{l.summary}</p>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
