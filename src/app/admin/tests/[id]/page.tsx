import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight, Headphones, BookOpen, PenLine } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AddSectionButtons, TestMetaForm, TestStatusControls } from "@/components/admin/test-editor";
import { SectionCard } from "@/components/dashboard/widgets";
import { Alert, Badge } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Edit test" };

const SKILLS_FOR_TYPE: Record<string, ("listening" | "reading" | "writing")[]> = {
  full: ["listening", "reading", "writing"],
  listening: ["listening"],
  reading: ["reading"],
  writing: ["writing"],
};
const ICON = { listening: Headphones, reading: BookOpen, writing: PenLine } as const;

export default async function AdminTestPage({ params }: PageProps<"/admin/tests/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireAdminViewer();
  const supabase = await createClient();
  const [{ data: test }, { data: sections }, { count: attempts }] = await Promise.all([
    supabase.from("mock_tests").select("*").eq("id", id).maybeSingle(),
    supabase.from("test_sections").select("id, skill, section_order, title, duration_minutes, audio_id, writing_prompt_id, questions(id)").eq("test_id", id).order("section_order"),
    supabase.from("test_attempts").select("id", { count: "exact", head: true }).eq("test_id", id),
  ]);
  if (!test) notFound();
  const locked = (attempts ?? 0) > 0;
  const totalQuestions = (sections ?? []).reduce((s, x) => s + (x.questions as unknown[]).length, 0);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/admin/tests" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Tests</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{test.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant={test.status === "published" ? "success" : "neutral"} className="capitalize">{test.status}</Badge>
            {totalQuestions} questions · {attempts ?? 0} attempts
          </p>
        </div>
        <TestStatusControls testId={id} status={test.status} hasAttempts={locked} />
      </header>
      {locked && <Alert variant="info" title="Structure locked">Students have attempted this test. Sections and questions can&apos;t be added or removed, but answer keys, transcripts and details can be corrected.</Alert>}

      <SectionCard title="Sections" action={!locked ? <AddSectionButtons testId={id} skills={SKILLS_FOR_TYPE[test.test_type] ?? []} /> : undefined}>
        {!sections?.length ? (
          <p className="text-sm text-muted-foreground">No sections yet. Add one above.</p>
        ) : (
          <ul className="divide-y divide-border">
            {sections.map((s) => {
              const Icon = ICON[s.skill as keyof typeof ICON] ?? BookOpen;
              const q = (s.questions as unknown[]).length;
              const missing = s.skill === "writing" ? (!s.writing_prompt_id ? "needs a prompt" : null) : !q ? "no questions" : s.skill === "listening" && !s.audio_id ? "needs audio" : null;
              return (
                <li key={s.id}>
                  <Link href={`/admin/tests/${id}/sections/${s.id}`} className="flex items-center gap-3 py-3 hover:text-primary">
                    <Icon className="size-4 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{s.section_order}. {s.title}</p>
                      <p className="text-xs capitalize text-muted-foreground">{s.skill} · {s.duration_minutes ?? "—"} min{s.skill !== "writing" ? ` · ${q} questions` : ""}</p>
                    </div>
                    {missing ? <Badge variant="warning">{missing}</Badge> : <Badge variant="success">ready</Badge>}
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="Details">
        <TestMetaForm
          testId={id}
          initial={{ slug: test.slug, title: test.title, description: test.description ?? "", testType: test.test_type, examTrack: test.exam_track, difficulty: test.difficulty, minPlan: test.min_plan }}
        />
      </SectionCard>
    </div>
  );
}
