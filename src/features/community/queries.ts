import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { communityDisplayName, type CommunityCategory } from "@/config/community";
import { sanitizeSearch } from "@/lib/validations/community";

/**
 * Community reads use the server (secret) client so we can show author names
 * from profiles — but only the public display name, never emails or other
 * profile fields. Visibility rules are applied here explicitly.
 */

export interface PostSummary {
  id: string;
  userId: string;
  author: string;
  category: CommunityCategory;
  title: string;
  excerpt: string;
  resultBand: number | null;
  resultTrack: "academic" | "general" | null;
  resultMonth: string | null;
  skill: string | null;
  isPinned: boolean;
  status: "published" | "hidden";
  createdAt: string;
  editedAt: string | null;
  likes: number;
  comments: number;
  likedByMe: boolean;
}

export interface PostDetail extends PostSummary {
  body: string;
}

export interface CommentItem {
  id: string;
  userId: string;
  author: string;
  body: string;
  status: "published" | "hidden";
  createdAt: string;
}

const POST_COLS =
  "id, user_id, category, title, body, result_band, result_track, result_month, skill, is_pinned, status, created_at, edited_at, profiles!community_posts_user_id_fkey(full_name), community_reactions(count), community_comments(count)";

type Row = {
  id: string;
  user_id: string;
  category: CommunityCategory;
  title: string;
  body: string;
  result_band: number | string | null;
  result_track: "academic" | "general" | null;
  result_month: string | null;
  skill: string | null;
  is_pinned: boolean;
  status: "published" | "hidden";
  created_at: string;
  edited_at: string | null;
  profiles: { full_name: string | null } | { full_name: string | null }[] | null;
  community_reactions: { count: number }[];
  community_comments: { count: number }[];
};

function one<T>(v: T | T[] | null): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

function excerptOf(body: string, max = 260): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

function toSummary(r: Row, liked: Set<string>): PostSummary {
  return {
    id: r.id,
    userId: r.user_id,
    author: communityDisplayName(one(r.profiles)?.full_name),
    category: r.category,
    title: r.title,
    excerpt: excerptOf(r.body),
    resultBand: r.result_band === null ? null : Number(r.result_band),
    resultTrack: r.result_track,
    resultMonth: r.result_month,
    skill: r.skill,
    isPinned: r.is_pinned,
    status: r.status,
    createdAt: r.created_at,
    editedAt: r.edited_at,
    likes: r.community_reactions?.[0]?.count ?? 0,
    comments: r.community_comments?.[0]?.count ?? 0,
    likedByMe: liked.has(r.id),
  };
}

async function likedSet(userId: string, postIds: string[]): Promise<Set<string>> {
  if (!postIds.length) return new Set();
  const { data } = await createAdminClient().from("community_reactions").select("post_id").eq("user_id", userId).in("post_id", postIds);
  return new Set((data ?? []).map((r) => r.post_id as string));
}

export const PAGE_SIZE = 15;

export async function listPosts(params: {
  viewerId: string;
  category?: CommunityCategory;
  sort: "new" | "top";
  q?: string;
  page: number;
  mine?: boolean;
}): Promise<{ posts: PostSummary[]; hasMore: boolean }> {
  const admin = createAdminClient();
  let query = admin.from("community_posts").select(POST_COLS).eq("community_comments.status", "published");
  if (params.mine) query = query.eq("user_id", params.viewerId);
  else query = query.eq("status", "published");
  if (params.category) query = query.eq("category", params.category);
  const q = sanitizeSearch(params.q);
  if (q) query = query.or(`title.ilike.%${q}%,body.ilike.%${q}%`);

  if (params.sort === "top") {
    // Rank recent posts by engagement in memory (fine at community scale).
    const since = new Date(Date.now() - 45 * 86_400_000).toISOString();
    const { data } = await query.gte("created_at", since).order("created_at", { ascending: false }).limit(300);
    const rows = (data ?? []) as unknown as Row[];
    const ranked = rows
      .map((r) => ({ r, score: (r.community_reactions?.[0]?.count ?? 0) * 2 + (r.community_comments?.[0]?.count ?? 0) }))
      .sort((a, b) => b.score - a.score || b.r.created_at.localeCompare(a.r.created_at))
      .map((x) => x.r);
    const slice = ranked.slice((params.page - 1) * PAGE_SIZE, params.page * PAGE_SIZE);
    const liked = await likedSet(params.viewerId, slice.map((r) => r.id));
    return { posts: slice.map((r) => toSummary(r, liked)), hasMore: ranked.length > params.page * PAGE_SIZE };
  }

  const from = (params.page - 1) * PAGE_SIZE;
  const { data } = await query
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE); // one extra row tells us if there is more
  const rows = (data ?? []) as unknown as Row[];
  const page = rows.slice(0, PAGE_SIZE);
  const liked = await likedSet(params.viewerId, page.map((r) => r.id));
  return { posts: page.map((r) => toSummary(r, liked)), hasMore: rows.length > PAGE_SIZE };
}

/** A post the viewer may see: published, their own, or any post for admins. */
export async function getPost(id: string, viewer: { id: string; isAdmin: boolean }): Promise<{ post: PostDetail; comments: CommentItem[] } | null> {
  const admin = createAdminClient();
  const { data } = await admin.from("community_posts").select(POST_COLS).eq("id", id).eq("community_comments.status", "published").maybeSingle();
  const row = data as unknown as Row | null;
  if (!row) return null;
  if (row.status !== "published" && row.user_id !== viewer.id && !viewer.isAdmin) return null;
  const liked = await likedSet(viewer.id, [row.id]);
  const { data: comments } = await admin
    .from("community_comments")
    .select("id, user_id, body, status, created_at, profiles!community_comments_user_id_fkey(full_name)")
    .eq("post_id", id)
    .order("created_at")
    .limit(300);
  const visible = (comments ?? []).filter((c) => c.status === "published" || c.user_id === viewer.id || viewer.isAdmin);
  return {
    post: { ...toSummary(row, liked), body: row.body },
    comments: visible.map((c) => ({
      id: c.id as string,
      userId: c.user_id as string,
      author: communityDisplayName(one(c.profiles as { full_name: string | null } | { full_name: string | null }[] | null)?.full_name),
      body: c.body as string,
      status: c.status as "published" | "hidden",
      createdAt: c.created_at as string,
    })),
  };
}

/** Sidebar stats: real counts only. */
export async function communityStats(): Promise<{ posts: number; members: number; stories: number }> {
  const admin = createAdminClient();
  const [{ count: posts }, { count: stories }, { data: authors }] = await Promise.all([
    admin.from("community_posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    admin.from("community_posts").select("id", { count: "exact", head: true }).eq("status", "published").eq("category", "exam_story"),
    admin.from("community_posts").select("user_id").eq("status", "published").limit(5000),
  ]);
  return { posts: posts ?? 0, stories: stories ?? 0, members: new Set((authors ?? []).map((a) => a.user_id)).size };
}
