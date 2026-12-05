import type { Metadata } from "next";
import { Headphones, BookOpen, PenLine, Mic } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/misc";
import { TestCatalog, AttemptHistory } from "@/components/exam/test-catalog";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Mock tests" };

const PARTS = [
  { icon: Headphones, name: "Listening", time: "≈30 min" },
  { icon: BookOpen, name: "Reading", time: "60 min" },
  { icon: PenLine, name: "Writing", time: "60 min" },
  { icon: Mic, name: "Speaking", time: "11–14 min" },
];

export default async function MockTestsPage() {
  const viewer = await requireOnboardedViewer();
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Full mock examinations"
        title="Mock tests"
        description="Sit a complete test under exam conditions. Listening, Reading and Writing run back-to-back with official timings and automatic submission; Speaking follows as a separate interview."
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {PARTS.map((p) => (
          <Card key={p.name} className="flex items-center gap-3 p-4">
            <p.icon className="size-5 text-primary" />
            <div>
              <p className="text-sm font-medium">{p.name}</p>
              <p className="text-xs text-muted-foreground">{p.time}</p>
            </div>
          </Card>
        ))}
      </div>
      <TestCatalog viewer={viewer} testType="full" />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">All test attempts</h2>
        <AttemptHistory viewer={viewer} />
      </section>
    </div>
  );
}
