import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import { mapWritingPrompt } from "@/features/tests/loader";
import { WritingEditor, type DraftSnapshot } from "@/components/writing/writing-editor";
import { isAiConfigured } from "@/lib/server-env";
import { limitFor, usageFor } from "@/lib/quota";
import { TASK_TYPE_LABELS } from "@/config/writing";
import { formatBand, formatDate } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Writing task" };

export default async function WritingTaskPage({ params }: PageProps<"/dashboard/writing/[promptId]">) {
  const { promptId } = await params;
  if (!z.string().uuid().safeParse(promptId).success) notFound();
  const viewer = await requireOnboardedViewer();
  const admin = createAdminClient();
  const { data: row } = await admin.from("writing_prompts").select("*").eq("id", promptId).maybeSingle();
  if (!row || (row.status !== "published" && !viewer.isAdmin)) notFound();
  const prompt = mapWritingPrompt(row);

  const [{ data: draft }, { data: past }, used] = await Promise.all([
    admin
      .from("writing_submissions")
      .select("id, content, time_spent_seconds")
      .eq("user_id", viewer.user.id)
      .eq("prompt_id", promptId)
      .is("attempt_id", null)
      .eq("status", "draft")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("writing_submissions")
      .select("id, status, submitted_at, word_count, writing_evaluations(overall_band)")
      .eq("user_id", viewer.user.id)
      .eq("prompt_id", promptId)
      .neq("status", "draft")
      .order("submitted_at", { ascending: false })
      .limit(5),
    usageFor(viewer.user.id, "writing"),
  ]);
  const { data: snaps } = draft
    ? await admin.from("writing_drafts").select("id, created_at, word_count, content").eq("submission_id", draft.id).order("created_at", { ascending: false }).limit(30)
    : { data: [] };
  const history: DraftSnapshot[] = (snaps ?? []).map((s) => ({ id: s.id, createdAt: s.created_at, wordCount: s.word_count, content: s.content }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/dashboard/writing" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Writing tasks
          </Link>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{prompt.title}</h1>
          <p className="text-sm text-muted-foreground">{TASK_TYPE_LABELS[prompt.taskType] ?? prompt.taskType}</p>
        </div>
        {past && past.length > 0 && (
          <div className="flex flex-wrap gap-2 text-sm">
            {past.map((p) => {
              const ev = (Array.isArray(p.writing_evaluations) ? p.writing_evaluations[0] : p.writing_evaluations) as { overall_band: number } | null;
              return (
                <Link key={p.id} href={`/dashboard/writing/submissions/${p.id}`} className="rounded-lg border border-border px-3 py-1.5 hover:bg-muted">
                  {formatDate(p.submitted_at)} · {ev ? `Band ${formatBand(Number(ev.overall_band))}` : p.status === "failed" ? "Failed" : "Pending"}
                </Link>
              );
            })}
          </div>
        )}
      </div>
      <WritingEditor
        key={draft?.id ?? "new"}
        prompt={prompt}
        initial={{ submissionId: draft?.id ?? null, content: draft?.content ?? "", timeSpentSeconds: draft?.time_spent_seconds ?? 0 }}
        history={history}
        aiConfigured={isAiConfigured()}
        quota={{ used, limit: limitFor(viewer.plan, "writing") }}
      />
    </div>
  );
}
