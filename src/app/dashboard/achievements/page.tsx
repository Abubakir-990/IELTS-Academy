import type { Metadata } from "next";
import {
  Award,
  BookA,
  CheckCircle2,
  Flag,
  Flame,
  Library,
  Lock,
  MessagesSquare,
  Mic,
  PenLine,
  SpellCheck,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { levelProgress } from "@/config/gamification";
import { SectionCard } from "@/components/dashboard/widgets";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, ProgressBar } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Achievements" };

const ICONS: Record<string, LucideIcon> = {
  flag: Flag,
  "check-circle": CheckCircle2,
  "pen-line": PenLine,
  mic: Mic,
  "messages-square": MessagesSquare,
  trophy: Trophy,
  flame: Flame,
  "book-a": BookA,
  library: Library,
  "spell-check": SpellCheck,
  award: Award,
};

const SOURCE_LABELS: Record<string, string> = {
  test_attempt: "Test",
  writing: "Writing",
  speaking: "Speaking",
  diagnostic: "Diagnostic",
  grammar: "Grammar quiz",
  vocabulary: "Vocabulary review",
  study_task: "Study-plan task",
  lesson: "Lesson",
};

export default async function AchievementsPage() {
  const { profile } = await requireOnboardedViewer();
  const supabase = await createClient();
  const [{ data: all }, { data: earned }, { count: mastered }, { count: grammarQuizzes }, { data: xpLog }] = await Promise.all([
    supabase.from("achievements").select("id, code, title, description, icon, category, xp_reward, threshold").order("sort_order"),
    supabase.from("user_achievements").select("achievement_id, earned_at").eq("user_id", profile.id),
    supabase.from("user_vocabulary").select("vocabulary_id", { count: "exact", head: true }).eq("user_id", profile.id).eq("status", "mastered"),
    supabase.from("grammar_attempts").select("id", { count: "exact", head: true }).eq("user_id", profile.id),
    supabase.from("progress_records").select("id, source_type, skill, xp_awarded, recorded_at").eq("user_id", profile.id).gt("xp_awarded", 0).order("recorded_at", { ascending: false }).limit(15),
  ]);
  const earnedAt = new Map((earned ?? []).map((e) => [e.achievement_id as string, e.earned_at as string]));
  const lp = levelProgress(profile.xp);

  // Progress towards count-based achievements, from the same data the server evaluates.
  const progressFor = (code: string): number | null => {
    if (code.startsWith("streak_")) return profile.longest_streak;
    if (code.startsWith("words_")) return mastered ?? 0;
    if (code === "grammar_10") return grammarQuizzes ?? 0;
    return null;
  };

  const list = all ?? [];
  const earnedCount = list.filter((a) => earnedAt.has(a.id)).length;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">Achievements</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Achievements & XP</h1>
        <p className="text-sm text-muted-foreground sm:text-[15px]">XP is awarded by the server when you complete real activities. {earnedCount} of {list.length} achievements unlocked.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5 md:col-span-2">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Level</p>
              <p className="text-3xl font-semibold tabular-nums">{lp.level}</p>
            </div>
            <p className="text-sm text-muted-foreground tabular-nums">{profile.xp.toLocaleString()} XP total</p>
          </div>
          <ProgressBar value={lp.current} max={lp.needed} className="mt-4 h-2.5" label="Progress to next level" />
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">{(lp.needed - lp.current).toLocaleString()} XP to level {lp.level + 1}</p>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex size-12 items-center justify-center rounded-xl bg-warning-soft"><Flame className="size-6 text-warning" /></span>
          <div>
            <p className="text-sm text-muted-foreground">Current streak</p>
            <p className="text-2xl font-semibold tabular-nums">{profile.current_streak} day{profile.current_streak === 1 ? "" : "s"}</p>
            <p className="text-xs text-muted-foreground">Best: {profile.longest_streak}</p>
          </div>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Badges</h2>
        {list.length === 0 ? (
          <EmptyState icon={Award} title="No achievements configured" description="Achievements appear here once they are set up." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((a) => {
              const Icon = ICONS[a.icon] ?? Award;
              const at = earnedAt.get(a.id);
              const progress = at ? null : progressFor(a.code);
              return (
                <li key={a.id}>
                  <Card className={cn("flex h-full gap-3 p-4", !at && "bg-muted/30")}>
                    <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", at ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground")}>
                      {at ? <Icon className="size-5" /> : <Lock className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={cn("font-medium", !at && "text-muted-foreground")}>{a.title}</p>
                        {a.xp_reward > 0 && <Badge variant={at ? "success" : "outline"} className="shrink-0">+{a.xp_reward} XP</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">{a.description}</p>
                      {at && <p className="mt-1 text-xs text-success">Unlocked {formatDate(at)}</p>}
                      {progress !== null && a.threshold > 1 && (
                        <div className="mt-2 flex items-center gap-2">
                          <ProgressBar value={Math.min(progress, a.threshold)} max={a.threshold} className="h-1.5" label={`${a.title} progress`} />
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{Math.min(progress, a.threshold)}/{a.threshold}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <SectionCard title="Recent XP" description="Your latest rewarded activities">
        {!xpLog?.length ? (
          <EmptyState icon={Sparkles} title="No XP yet" description="Complete a test, a writing task, a quiz or a study-plan task to earn XP." />
        ) : (
          <ul className="divide-y divide-border">
            {xpLog.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{SOURCE_LABELS[r.source_type] ?? r.source_type}</p>
                  <p className="text-xs capitalize text-muted-foreground">{r.skill} · {formatDate(r.recorded_at)}</p>
                </div>
                <span className="font-medium tabular-nums text-success">+{r.xp_awarded} XP</span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
