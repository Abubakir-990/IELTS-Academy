import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { PostComposer } from "@/components/community/interactive";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Share your experience" };

export default async function NewPostPage() {
  await requireOnboardedViewer();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/dashboard/community" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Community
      </Link>
      <PageHeader eyebrow="Community" title="Share your experience" description="Your story, tip or question helps other learners prepare smarter. Posts show your first name and last initial only." />
      <Card className="p-5 sm:p-6">
        <PostComposer />
      </Card>
    </div>
  );
}
