"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { notify } from "@/services/notifications";
import { adminAction, audit, type ActionResult } from "@/features/admin/guard";

const uuid = z.string().uuid();

function refresh(postId?: string) {
  revalidatePath("/admin/community");
  revalidatePath("/dashboard/community");
  if (postId) revalidatePath(`/dashboard/community/${postId}`);
}

/** Hide or restore a post. Resolves its open reports either way. */
export async function moderatePost(postId: string, action: "hide" | "restore" | "pin" | "unpin"): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(postId).success || !["hide", "restore", "pin", "unpin"].includes(action)) return { error: "Invalid request." };
    const admin = createAdminClient();
    const { data: post } = await admin.from("community_posts").select("id, user_id, title").eq("id", postId).maybeSingle();
    if (!post) return { error: "Post not found." };
    const update =
      action === "hide" ? { status: "hidden" } : action === "restore" ? { status: "published" } : { is_pinned: action === "pin" };
    const { error } = await admin.from("community_posts").update(update).eq("id", postId);
    if (error) return { error: "Could not update the post." };
    if (action === "hide" || action === "restore") {
      await admin.from("community_reports").update({ resolved_at: new Date().toISOString(), resolved_by: viewer.user.id }).eq("post_id", postId).is("resolved_at", null);
    }
    if (action === "hide") {
      await notify(post.user_id, "community", "A moderator hid one of your posts", `“${post.title.slice(0, 80)}” doesn't meet the community rules.`, `/dashboard/community/${postId}`);
    }
    await audit(viewer.user.id, `community.post_${action}`, "community_post", postId);
    refresh(postId);
    return {};
  });
}

export async function deletePostAsAdmin(postId: string): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(postId).success) return { error: "Invalid request." };
    const admin = createAdminClient();
    const { data: post } = await admin.from("community_posts").select("id, user_id, title").eq("id", postId).maybeSingle();
    if (!post) return { error: "Post not found." };
    const { error } = await admin.from("community_posts").delete().eq("id", postId);
    if (error) return { error: "Could not delete the post." };
    await audit(viewer.user.id, "community.post_delete", "community_post", postId, { title: post.title, author: post.user_id });
    refresh();
    return {};
  });
}

export async function moderateComment(commentId: string, action: "hide" | "restore" | "delete"): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(commentId).success || !["hide", "restore", "delete"].includes(action)) return { error: "Invalid request." };
    const admin = createAdminClient();
    const { data: c } = await admin.from("community_comments").select("id, post_id, user_id").eq("id", commentId).maybeSingle();
    if (!c) return { error: "Comment not found." };
    await admin.from("community_reports").update({ resolved_at: new Date().toISOString(), resolved_by: viewer.user.id }).eq("comment_id", commentId).is("resolved_at", null);
    const res =
      action === "delete"
        ? await admin.from("community_comments").delete().eq("id", commentId)
        : await admin.from("community_comments").update({ status: action === "hide" ? "hidden" : "published" }).eq("id", commentId);
    if (res.error) return { error: "Could not update the comment." };
    await audit(viewer.user.id, `community.comment_${action}`, "community_comment", commentId, { post: c.post_id, author: c.user_id });
    refresh(c.post_id);
    return {};
  });
}

/** Dismiss reports without changing the content. */
export async function dismissReports(target: { postId?: string; commentId?: string }): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    const postId = target.postId && uuid.safeParse(target.postId).success ? target.postId : undefined;
    const commentId = target.commentId && uuid.safeParse(target.commentId).success ? target.commentId : undefined;
    if (Boolean(postId) === Boolean(commentId)) return { error: "Invalid request." };
    const admin = createAdminClient();
    await admin
      .from("community_reports")
      .update({ resolved_at: new Date().toISOString(), resolved_by: viewer.user.id })
      .eq(postId ? "post_id" : "comment_id", (postId ?? commentId)!)
      .is("resolved_at", null);
    await audit(viewer.user.id, "community.reports_dismiss", postId ? "community_post" : "community_comment", (postId ?? commentId)!);
    refresh(postId);
    return {};
  });
}
