import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, EyeOff, MessageCircle, Pin } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { getPost } from "@/features/community/queries";
import { AuthorAvatar, CategoryChip, ResultBadge } from "@/components/community/ui";
import { CommentActions, CommentForm, LikeButton, PostMenu } from "@/components/community/interactive";
import { Alert } from "@/components/ui/misc";
import { formatDate, formatRelative } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Community post" };

export default async function PostPage({ params, searchParams }: PageProps<"/dashboard/community/[id]">) {
  const viewer = await requireOnboardedViewer();
  const { id } = await params;
  const sp = await searchParams;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const data = await getPost(id, { id: viewer.user.id, isAdmin: viewer.isAdmin });
  if (!data) notFound();
  const { post, comments } = data;
  const isOwner = post.userId === viewer.user.id;
  const hidden = post.status === "hidden";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/dashboard/community" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Community
      </Link>

      {sp.posted === "1" && <Alert variant="success" title="Published!">Thanks for sharing — other learners can now read and reply.</Alert>}
      {hidden && (
        <Alert variant="warning" title="Hidden for review">
          {isOwner ? "This post was reported and is hidden while a moderator reviews it. Only you and moderators can see it." : "This post is hidden from the community."}
        </Alert>
      )}

      <article className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7">
        <header className="flex items-start gap-3">
          <AuthorAvatar userId={post.userId} name={post.author} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{post.author}{isOwner && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}</p>
            <p className="text-sm text-muted-foreground">
              <time dateTime={post.createdAt} title={formatDate(post.createdAt)}>{formatRelative(post.createdAt)}</time>
              {post.editedAt && " · edited"}
            </p>
          </div>
          <PostMenu postId={post.id} isOwner={isOwner} />
        </header>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <CategoryChip category={post.category} />
          {post.isPinned && <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary"><Pin className="size-3" /> Pinned</span>}
          {post.skill && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium capitalize">{post.skill}</span>}
          {hidden && <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning"><EyeOff className="size-3" /> Hidden</span>}
        </div>
        <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-[28px]">{post.title}</h1>
        {post.resultBand !== null && (
          <div className="mt-3">
            <ResultBadge band={post.resultBand} track={post.resultTrack} month={post.resultMonth} />
          </div>
        )}
        <div className="mt-5 whitespace-pre-wrap break-words text-[16px] leading-relaxed">{post.body}</div>
        <footer className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <LikeButton postId={post.id} initialLiked={post.likedByMe} initialCount={post.likes} disabled={hidden} />
          <a href="#comments" className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:border-foreground/30">
            <MessageCircle className="size-4" /> {comments.length} {comments.length === 1 ? "comment" : "comments"}
          </a>
        </footer>
      </article>

      <section id="comments" className="scroll-mt-20 space-y-4">
        <h2 className="text-lg font-semibold">Comments</h2>
        {!hidden && <CommentForm postId={post.id} />}
        {comments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No comments yet. Start the conversation.</p>
        ) : (
          <ol className="space-y-3">
            {comments.map((c) => (
              <li key={c.id} className="flex gap-3 rounded-2xl border border-border bg-surface p-4">
                <AuthorAvatar userId={c.userId} name={c.author} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-sm">
                    <span className="font-medium">{c.author}</span>
                    {c.userId === post.userId && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">Author</span>}
                    <span className="text-muted-foreground">· {formatRelative(c.createdAt)}</span>
                    {c.status === "hidden" && <span className="text-xs text-warning">· hidden</span>}
                    <span className="ml-auto"><CommentActions commentId={c.id} isOwner={c.userId === viewer.user.id} /></span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{c.body}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
