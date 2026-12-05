import type { Metadata } from "next";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/misc";
import { TestCatalog, AttemptHistory } from "@/components/exam/test-catalog";

export const metadata: Metadata = { title: "Listening" };

export default async function ListeningPage() {
  const viewer = await requireOnboardedViewer();
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Listening"
        title="Listening practice"
        description="Four sections, 40 questions, about 30 minutes. Exam mode plays each recording once with no transcript until you submit; practice mode lets you replay and read the transcript afterwards."
      />
      <TestCatalog viewer={viewer} testType="listening" />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Your listening history</h2>
        <AttemptHistory viewer={viewer} testType="listening" />
      </section>
    </div>
  );
}
