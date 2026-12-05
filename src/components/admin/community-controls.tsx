"use client";

import { Button } from "@/components/ui/button";
import { useAdminAction } from "@/components/admin/use-action";
import { deletePostAsAdmin, dismissReports, moderateComment, moderatePost } from "@/features/admin/actions/community";

export function PostModeration({ postId, status, pinned, hasReports }: { postId: string; status: string; pinned: boolean; hasReports: boolean }) {
  const { pending, run } = useAdminAction();
  return (
    <div className="flex flex-wrap gap-2">
      {status === "published" ? (
        <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => moderatePost(postId, "hide"), { success: "Post hidden" })}>Hide</Button>
      ) : (
        <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => moderatePost(postId, "restore"), { success: "Post restored" })}>Restore</Button>
      )}
      {status === "published" && (
        <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => moderatePost(postId, pinned ? "unpin" : "pin"), { success: pinned ? "Unpinned" : "Pinned" })}>
          {pinned ? "Unpin" : "Pin"}
        </Button>
      )}
      {hasReports && (
        <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => dismissReports({ postId }), { success: "Reports dismissed" })}>Dismiss reports</Button>
      )}
      <Button
        size="sm"
        variant="danger"
        loading={pending}
        onClick={() => {
          if (window.confirm("Delete this post permanently, with its comments?")) run(() => deletePostAsAdmin(postId), { success: "Post deleted" });
        }}
      >
        Delete
      </Button>
    </div>
  );
}

export function CommentModeration({ commentId, status, hasReports }: { commentId: string; status: string; hasReports: boolean }) {
  const { pending, run } = useAdminAction();
  return (
    <div className="flex flex-wrap gap-2">
      {status === "published" ? (
        <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => moderateComment(commentId, "hide"), { success: "Comment hidden" })}>Hide</Button>
      ) : (
        <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => moderateComment(commentId, "restore"), { success: "Comment restored" })}>Restore</Button>
      )}
      {hasReports && <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => dismissReports({ commentId }), { success: "Reports dismissed" })}>Dismiss</Button>}
      <Button size="sm" variant="danger" loading={pending} onClick={() => window.confirm("Delete this comment?") && run(() => moderateComment(commentId, "delete"), { success: "Comment deleted" })}>Delete</Button>
    </div>
  );
}
