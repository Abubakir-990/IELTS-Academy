import Link from "next/link";
import { EyeOff, Heart, Lightbulb, MessageCircle, Pin, Trophy } from "lucide-react";
import { CATEGORY_ICONS } from "@/components/community/icons";
import { avatarTone, categoryById, type CommunityCategory } from "@/config/community";
import type { PostSummary } from "@/features/community/queries";
import { cn } from "@/lib/utils/cn";
import { formatBand, formatRelative, initials } from "@/lib/utils/format";

export function CategoryIcon({ category, className }: { category: CommunityCategory; className?: string }) {
  const c = categoryById(category);
  const Icon = CATEGORY_ICONS[c?.icon ?? "Lightbulb"] ?? Lightbulb;
  return <Icon className={className} />;
}

export function CategoryChip({ category, className }: { category: CommunityCategory; className?: string }) {
  const c = categoryById(category);
  if (!c) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", c.chip, className)}>
      <CategoryIcon category={category} className="size-3" />
      {c.short}
    </span>
  );
}

export function AuthorAvatar({ userId, name, size = "md" }: { userId: string; name: string; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white",
        avatarTone(userId),
        size === "sm" ? "size-7 text-[11px]" : "size-10 text-sm",
      )}
    >
      {initials(name)}
    </span>
  );
}

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export function ResultBadge({ band, track, month }: { band: number | null; track: "academic" | "general" | null; month: string | null }) {
  if (band === null) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
      <Trophy className="size-3.5" />
      Band {formatBand(band)}
      {track && <span className="font-normal opacity-90">· {track === "academic" ? "Academic" : "General"}</span>}
      {month && <span className="font-normal opacity-90">· {MONTH.format(new Date(month))}</span>}
    </span>
  );
}

export function PostCard({ post }: { post: PostSummary }) {
  return (
    <article className={cn("group relative rounded-2xl border bg-surface p-5 shadow-xs transition hover:border-primary/40 hover:shadow-md", post.isPinned ? "border-primary/40" : "border-border")}>
      <div className="flex items-start gap-3">
        <AuthorAvatar userId={post.userId} name={post.author} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="font-medium">{post.author}</span>
            <span className="text-muted-foreground">· {formatRelative(post.createdAt)}</span>
            <CategoryChip category={post.category} />
            {post.isPinned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                <Pin className="size-3" /> Pinned
              </span>
            )}
            {post.status === "hidden" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
                <EyeOff className="size-3" /> Hidden for review
              </span>
            )}
          </div>
          <h3 className="mt-2 text-lg font-semibold leading-snug">
            <Link href={`/dashboard/community/${post.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {post.title}
            </Link>
          </h3>
          <ResultBadge band={post.resultBand} track={post.resultTrack} month={post.resultMonth} />
          <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-muted-foreground">{post.excerpt}</p>
          <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
            <span className={cn("inline-flex items-center gap-1.5", post.likedByMe && "text-rose-600 dark:text-rose-400")}>
              <Heart className={cn("size-4", post.likedByMe && "fill-current")} /> {post.likes}
              <span className="sr-only">found this helpful</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="size-4" /> {post.comments}
              <span className="sr-only">comments</span>
            </span>
            {post.skill && <span className="ml-auto rounded-md bg-muted px-2 py-0.5 text-xs capitalize">{post.skill}</span>}
          </div>
        </div>
      </div>
    </article>
  );
}
