import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/server-env";
import { GrammarQuiz, type Exercise } from "@/components/grammar/grammar-quiz";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";

export async function generateMetadata({ params }: PageProps<"/dashboard/grammar/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("grammar_lessons").select("title").eq("slug", slug).maybeSingle();
  return { title: data?.title ?? "Grammar lesson" };
}

export default async function GrammarLessonPage({ params }: PageProps<"/dashboard/grammar/[slug]">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) notFound();
  const viewer = await requireOnboardedViewer();
  const supabase = await createClient();
  const [{ data: lesson }, { data: prefs }] = await Promise.all([
    supabase.from("grammar_lessons").select("*").eq("slug", slug).eq("status", "published").maybeSingle(),
    supabase.from("user_preferences").select("tutor_language, explanation_language").eq("user_id", viewer.user.id).maybeSingle(),
  ]);
  if (!lesson) notFound();
  const examples = (lesson.examples ?? []) as { sentence: string; note?: string }[];
  const mistakes = (lesson.common_mistakes ?? []) as { wrong: string; right: string; why: string }[];
  const lang = (prefs?.tutor_language ?? "en") as "en" | "uz" | "ru";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/dashboard/grammar" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Grammar</Link>
      <header className="space-y-2">
        <div className="flex gap-2"><Badge>{lesson.level}</Badge><Badge variant="neutral">{lesson.topic}</Badge></div>
        <h1 className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
        <p className="text-muted-foreground">{lesson.summary}</p>
      </header>

      <Card className="p-5">
        <Tabs defaultValue={prefs?.explanation_language === "uz" && lesson.explanation_uz ? "uz" : "en"}>
          {lesson.explanation_uz && (
            <TabsList className="mb-3">
              <TabsTrigger value="en">English</TabsTrigger>
              <TabsTrigger value="uz">O&apos;zbekcha</TabsTrigger>
            </TabsList>
          )}
          <TabsContent value="en"><div className="whitespace-pre-line text-[15px] leading-relaxed">{lesson.explanation_en}</div></TabsContent>
          {lesson.explanation_uz && <TabsContent value="uz"><div className="whitespace-pre-line text-[15px] leading-relaxed">{lesson.explanation_uz}</div></TabsContent>}
        </Tabs>
      </Card>

      {examples.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Examples</h2>
          <ul className="space-y-2">
            {examples.map((e, i) => (
              <li key={i} className="rounded-lg border border-border bg-surface p-3 text-sm">
                <p className="font-medium">{e.sentence}</p>
                {e.note && <p className="text-muted-foreground">{e.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {mistakes.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Common mistakes</h2>
          <ul className="space-y-2">
            {mistakes.map((m, i) => (
              <li key={i} className="space-y-1 rounded-lg border border-border bg-surface p-3 text-sm">
                <p className="flex items-start gap-2"><XCircle className="mt-0.5 size-4 shrink-0 text-danger" /><span className="line-through decoration-danger/50">{m.wrong}</span></p>
                <p className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /><span className="font-medium">{m.right}</span></p>
                <p className="pl-6 text-muted-foreground">{m.why}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold">Practice quiz</h2>
        <GrammarQuiz slug={lesson.slug} exercises={(lesson.exercises ?? []) as Exercise[]} language={lang} aiConfigured={isAiConfigured()} />
      </section>
    </div>
  );
}
