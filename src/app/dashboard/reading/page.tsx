import type { Metadata } from "next";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/misc";
import { TestCatalog, AttemptHistory } from "@/components/exam/test-catalog";

export const metadata: Metadata = { title: "Reading" };

export default async function ReadingPage() {
  const viewer = await requireOnboardedViewer();
  const academic = viewer.profile.exam_track === "academic";
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={academic ? "Academic Reading" : "General Training Reading"}
        title="Reading practice"
        description={
          academic
            ? "Three long passages, 40 questions, 60 minutes. Highlight text, add notes and flag questions as you go."
            : "Short everyday texts, workplace texts and a longer general-interest passage: 40 questions in 60 minutes."
        }
      />
      <TestCatalog viewer={viewer} testType="reading" />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Your reading history</h2>
        <AttemptHistory viewer={viewer} testType="reading" />
      </section>
    </div>
  );
}
