"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { notify } from "@/services/notifications";
import { AUTO_HIDE_REPORTS, communityDisplayName } from "@/config/community";
import { commentSchema, postSchema, reportSchema, type PostInput } from "@/lib/validations/community";

export interface CommunityResult {
  error?: string;
  fieldErrors?: Record<string, string>;
}

const uuid = z.string().uuid();

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0])] ??= i.message;
  return out;
}

async function limited(key: string, limit: number, windowSeconds: number) {
  return !(await checkRateLimit(key, limit, windowSeconds));
}

/** The author (or nobody) — admins moderate from the admin panel. */
async function ownPost(postId: string, userId: string) {
  const { data } = await createAdminClient().from("community_posts").select("id, user_id, status").eq("id", postId).maybeSingle();
  return data && data.user_id === userId ? data : null;
}

function toRow(v: z.output<typeof postSchema>) {
  return {
    category: v.category,
    title: v.title,
    body: v.body,
    result_band: v.resultBand ?? null,
    result_track: v.resultBand !== undefined ? (v.resultTrack ?? null) : null,
    result_month: v.resultBand !== undefined && v.resultMonth ? `${v.resultMonth}-01` : null,
    skill: v.skill ?? null,
  };
}

export async function createPost(input: PostInput): Promise<CommunityResult> {
  const viewer = await requireOnboardedViewer();
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues) };
  if (await limited(`community:post:${viewer.user.id}`, 5, 3600)) return { error: "You've posted a lot in the last hour. Please wait a little before posting again." };
  const { data, error } = await createAdminClient()
    .from("community_posts")
    .insert({ user_id: viewer.user.id, ...toRow(parsed.data) })
    .select("id")
    .single();
  if (error || !data) return { error: "Could not publish your post. Please try again." };
  revalidatePath("/dashboard/community");
  redirect(`/dashboard/community/${data.id}?posted=1`);
}

export async function updatePost(postId: string, input: PostInput): Promise<CommunityResult> {
  const viewer = await requireOnboardedViewer();
  if (!uuid.safeParse(postId).success) return { error: "Post not found." };
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues) };
  if (!(await ownPost(postId, viewer.user.id))) return { error: "You can only edit your own posts." };
  if (await limited(`community:edit:${viewer.user.id}`, 20, 3600)) return { error: "Too many edits. Please wait a little." };
  const { error } = await createAdminClient()
    .from("community_posts")
    .update({ ...toRow(parsed.data), edited_at: new Date().toISOString() })
    .eq("id", postId)
    .eq("user_id", viewer.user.id);
  if (error) return { error: "Could not save your changes." };
  revalidatePath("/dashboard/community");
  redirect(`/dashboard/community/${postId}`);
}

export async function deletePost(postId: string): Promise<CommunityResult> {
  const viewer = await requireOnboardedViewer();
  if (!uuid.safeParse(postId).success || !(await ownPost(postId, viewer.user.id))) return { error: "You can only delete your own posts." };
  const { error } = await createAdminClient().from("community_posts").delete().eq("id", postId).eq("user_id", viewer.user.id);
  if (error) return { error: "Could not delete the post." };
  revalidatePath("/dashboard/community");
  redirect("/dashboard/community?deleted=1");
}

export async function toggleReaction(postId: string): Promise<CommunityResult & { liked?: boolean }> {
  const viewer = await requireOnboardedViewer();
  if (!uuid.safeParse(postId).success) return { error: "Post not found." };
  if (await limited(`community:react:${viewer.user.id}`, 60, 60)) return { error: "Slow down a little." };
  const admin = createAdminClient();
  const { data: post } = await admin.from("community_posts").select("id, status").eq("id", postId).maybeSingle();
  if (!post || post.status !== "published") return { error: "Post not found." };
  const { data: existing } = await admin.from("community_reactions").select("post_id").eq("post_id", postId).eq("user_id", viewer.user.id).maybeSingle();
  if (existing) {
    await admin.from("community_reactions").delete().eq("post_id", postId).eq("user_id", viewer.user.id);
    return { liked: false };
  }
  const { error } = await admin.from("community_reactions").insert({ post_id: postId, user_id: viewer.user.id });
  if (error && error.code !== "23505") return { error: "Could not save your reaction." };
  return { liked: true };
}

export async function addComment(postId: string, body: string): Promise<CommunityResult> {
  const viewer = await requireOnboardedViewer();
  if (!uuid.safeParse(postId).success) return { error: "Post not found." };
  const parsed = commentSchema.safeParse({ body });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues) };
  if (await limited(`community:comment:${viewer.user.id}`, 15, 600)) return { error: "You're commenting very fast. Please wait a few minutes." };
  const admin = createAdminClient();
  const { data: post } = await admin.from("community_posts").select("id, user_id, title, status").eq("id", postId).maybeSingle();
  if (!post || post.status !== "published") return { error: "This post is no longer available." };
  const { error } = await admin.from("community_comments").insert({ post_id: postId, user_id: viewer.user.id, body: parsed.data.body });
  if (error) return { error: "Could not post your comment." };
  if (post.user_id !== viewer.user.id) {
    await notify(
      post.user_id,
      "community",
      `${communityDisplayName(viewer.profile.full_name)} replied to your post`,
      `“${post.title.slice(0, 80)}”`,
      `/dashboard/community/${postId}#comments`,
    );
  }
  revalidatePath(`/dashboard/community/${postId}`);
  return {};
}

export async function deleteComment(commentId: string): Promise<CommunityResult> {
  const viewer = await requireOnboardedViewer();
  if (!uuid.safeParse(commentId).success) return { error: "Comment not found." };
  const admin = createAdminClient();
  const { data: c } = await admin.from("community_comments").select("id, user_id, post_id").eq("id", commentId).maybeSingle();
  if (!c || c.user_id !== viewer.user.id) return { error: "You can only delete your own comments." };
  await admin.from("community_comments").delete().eq("id", commentId).eq("user_id", viewer.user.id);
  revalidatePath(`/dashboard/community/${c.post_id}`);
  return {};
}

export async function reportContent(target: { postId?: string; commentId?: string }, reason: string): Promise<CommunityResult> {
  const viewer = await requireOnboardedViewer();
  const postId = target.postId && uuid.safeParse(target.postId).success ? target.postId : undefined;
  const commentId = target.commentId && uuid.safeParse(target.commentId).success ? target.commentId : undefined;
  if (Boolean(postId) === Boolean(commentId)) return { error: "Nothing to report." };
  const parsed = reportSchema.safeParse({ reason });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues) };
  if (await limited(`community:report:${viewer.user.id}`, 10, 3600)) return { error: "Too many reports. Please try later." };
  const admin = createAdminClient();
  const { error } = await admin.from("community_reports").insert({ reporter_id: viewer.user.id, post_id: postId ?? null, comment_id: commentId ?? null, reason: parsed.data.reason });
  if (error && error.code !== "23505") return { error: "Could not send the report." };

  // Several independent reports hide the item until a moderator reviews it.
  const column = postId ? "post_id" : "comment_id";
  const id = (postId ?? commentId)!;
  const { count } = await admin.from("community_reports").select("id", { count: "exact", head: true }).eq(column, id).is("resolved_at", null);
  if ((count ?? 0) >= AUTO_HIDE_REPORTS) {
    await admin.from(postId ? "community_posts" : "community_comments").update({ status: "hidden" }).eq("id", id);
  }
  return {};
}
