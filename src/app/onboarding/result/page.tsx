import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Trophy } from "lucide-react";
import { requireViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { ProgressBar, Alert } from "@/components/ui/misc";
import { formatBand } from "@/lib/utils/format";

export default async function DiagnosticResultPage({ searchParams }: PageProps<"/onboarding/result">) {
  const { profile } = await requireViewer();
  const { id } = await searchParams;
  if (typeof id !== "string") notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("diagnostic_attempts").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const breakdown = data.skill_breakdown as Record<string, { correct: number; total: number }>;
  return (
    <div className="mx-auto w-full max-w-lg animate-slide-up space-y-6 text-center">
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-success-soft text-success">
        <Trophy className="size-7" />
      </div>
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Your starting point</h1>
        <p className="text-muted-foreground">
          You answered {data.score} of {data.total} questions correctly.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-sm text-muted-foreground">Estimated band</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums">{formatBand(Number(data.estimated_band))}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-sm text-muted-foreground">Target band</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums text-primary">{formatBand(profile.target_band)}</p>
        </div>
      </div>
      <div className="space-y-3 rounded-xl border border-border bg-surface p-5 text-left">
        {Object.entries(breakdown).map(([k, v]) => (
          <div key={k} className="space-y-1.5">
            <div className="flex justify-between text-sm">
              <span className="capitalize">{k}</span>
              <span className="tabular-nums text-muted-foreground">{v.correct}/{v.total}</span>
            </div>
            <ProgressBar value={v.correct} max={v.total} />
          </div>
        ))}
      </div>
      <Alert variant="info" className="text-left">
        This is a short placement estimate based on grammar, vocabulary and reading. Take full Listening, Reading,
        Writing and Speaking practice tests for skill-level bands.
      </Alert>
      <Button asChild size="lg">
        <Link href="/dashboard?welcome=1">
          Go to my dashboard <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}
