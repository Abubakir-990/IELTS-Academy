import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { getPost } from "@/features/community/queries";
import { PostComposer } from "@/components/community/interactive";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditPostPage({ params }: PageProps<"/dashboard/community/[id]/edit">) {
  const viewer = await requireOnboardedViewer();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const data = await getPost(id, { id: viewer.user.id, isAdmin: false });
  if (!data || data.post.userId !== viewer.user.id) notFound();
  const p = data.post;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/dashboard/community/${id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to post
      </Link>
      <PageHeader eyebrow="Community" title="Edit your post" />
      <Card className="p-5 sm:p-6">
        <PostComposer
          postId={id}
          initial={{
            category: p.category,
            title: p.title,
            body: p.body,
            resultBand: p.resultBand === null ? "" : String(p.resultBand),
            resultTrack: p.resultTrack ?? "",
            resultMonth: p.resultMonth ? p.resultMonth.slice(0, 7) : "",
            skill: p.skill ?? "",
          }}
        />
      </Card>
    </div>
  );
}
