import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { TestMetaForm } from "@/components/admin/test-editor";
import { SectionCard } from "@/components/dashboard/widgets";

export const metadata: Metadata = { title: "New test" };

export default async function NewTestPage() {
  await requireAdminViewer();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/admin/tests" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Tests</Link>
      <h1 className="text-2xl font-semibold tracking-tight">New test</h1>
      <SectionCard title="Details" description="The test starts as a draft. Add sections next, then publish.">
        <TestMetaForm />
      </SectionCard>
      <p className="text-sm text-muted-foreground">All test content must be original. Do not copy material from published IELTS tests or other commercial sources.</p>
    </div>
  );
}
