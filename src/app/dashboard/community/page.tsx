import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, AudioLines, MessagesSquare, PenSquare, Search, ShieldCheck, Sparkles } from "lucide-react";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { COMMUNITY_CATEGORIES, CATEGORY_IDS, type CommunityCategory } from "@/config/community";
import { communityStats, listPosts } from "@/features/community/queries";
import { CATEGORY_ICONS } from "@/components/community/icons";
import { PostCard } from "@/components/community/ui";
import { Button } from "@/components/ui/button";
import { Alert, EmptyState } from "@/components/ui/misc";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Community" };

function href(params: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return `/dashboard/community${qs ? `?${qs}` : ""}`;
}

export default async function CommunityPage({ searchParams }: PageProps<"/dashboard/community">) {
  const viewer = await requireOnboardedViewer();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const category = (CATEGORY_IDS as readonly string[]).includes(str("category") ?? "") ? (str("category") as CommunityCategory) : undefined;
  const sort = str("sort") === "top" ? "top" : "new";
  const mine = str("mine") === "1";
  const q = str("q")?.slice(0, 60);
  const page = Math.min(50, Math.max(1, Number(str("page")) || 1));

  const [{ posts, hasMore }, stats] = await Promise.all([
    listPosts({ viewerId: viewer.user.id, category, sort, q, page, mine }),
    communityStats(),
  ]);
  const base = { category, sort: sort === "top" ? "top" : undefined, q, mine: mine ? "1" : undefined };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 size-72 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium ring-1 ring-white/20">
              <MessagesSquare className="size-3.5" /> IELTS Academy Community
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">Learn from people who&apos;ve been there</h1>
            <p className="mt-2 text-[15px] text-white/80">Real exam stories, strategies that worked, honest questions and study buddies — shared by learners like you.</p>
          </div>
          <div className="flex flex-col items-start gap-3 md:items-end">
            <Button asChild size="lg" className="bg-white text-indigo-700 shadow-lg hover:bg-white/90">
              <Link href="/dashboard/community/new"><PenSquare /> Share your experience</Link>
            </Button>
            {stats.posts > 0 && (
              <p className="text-sm text-white/80">
                {stats.posts} {stats.posts === 1 ? "post" : "posts"} · {stats.members} {stats.members === 1 ? "member sharing" : "members sharing"} · {stats.stories} exam {stats.stories === 1 ? "story" : "stories"}
              </p>
            )}
          </div>
        </div>
      </section>

      {str("deleted") === "1" && <Alert variant="success">Your post was deleted.</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-4">
          {/* Categories */}
          <nav aria-label="Categories" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-thin">
            <Link
              href={href({ ...base, category: undefined })}
              className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition", !category ? "border-transparent bg-foreground text-background" : "border-border bg-surface hover:border-foreground/30")}
            >
              All
            </Link>
            {COMMUNITY_CATEGORIES.map((c) => {
              const Icon = CATEGORY_ICONS[c.icon]!;
              const active = category === c.id;
              return (
                <Link
                  key={c.id}
                  href={href({ ...base, category: c.id })}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition",
                    active ? "border-transparent bg-foreground text-background" : "border-border bg-surface hover:border-foreground/30",
                  )}
                >
                  <Icon className="size-3.5" /> {c.label}
                </Link>
              );
            })}
          </nav>

          {/* Sort + search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-xl border border-border bg-surface p-1 text-sm">
              {[
                { id: "new", label: "Latest", params: { ...base, sort: undefined, mine: undefined } },
                { id: "top", label: "Top this month", params: { ...base, sort: "top", mine: undefined } },
                { id: "mine", label: "My posts", params: { ...base, sort: undefined, mine: "1" } },
              ].map((t) => {
                const active = t.id === "mine" ? mine : !mine && sort === t.id;
                return (
                  <Link key={t.id} href={href(t.params)} className={cn("rounded-lg px-3 py-1.5 font-medium transition", active ? "bg-primary text-white shadow-xs" : "text-muted-foreground hover:text-foreground")}>
                    {t.label}
                  </Link>
                );
              })}
            </div>
            <form action="/dashboard/community" className="relative sm:w-72" role="search">
              {category && <input type="hidden" name="category" value={category} />}
              {sort === "top" && <input type="hidden" name="sort" value="top" />}
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <label htmlFor="community-search" className="sr-only">Search posts</label>
              <input
                id="community-search"
                name="q"
                defaultValue={q}
                placeholder="Search posts…"
                className="h-10 w-full rounded-xl border border-input bg-surface pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring/40"
              />
            </form>
          </div>

          {/* Feed */}
          {posts.length === 0 ? (
            <EmptyState
              icon={MessagesSquare}
              title={q ? "No posts match your search" : mine ? "You haven't posted yet" : "No posts here yet"}
              description={q ? "Try other words or another category." : "Be the first to share — your experience could be exactly what someone needs today."}
              action={
                <Button asChild>
                  <Link href="/dashboard/community/new"><PenSquare /> Write a post</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {posts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          )}
          {(page > 1 || hasMore) && (
            <div className="flex items-center justify-between">
              {page > 1 ? <Button asChild variant="secondary"><Link href={href({ ...base, page: String(page - 1) })}>Newer</Link></Button> : <span />}
              {hasMore && <Button asChild variant="secondary"><Link href={href({ ...base, page: String(page + 1) })}>Older <ArrowRight /></Link></Button>}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-primary" /> What to share</h2>
            <ul className="mt-3 space-y-3">
              {COMMUNITY_CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICONS[c.icon]!;
                return (
                  <li key={c.id} className="flex gap-3">
                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white", c.tone)}><Icon className="size-4" /></span>
                    <div>
                      <p className="text-sm font-medium">{c.label}</p>
                      <p className="text-xs text-muted-foreground">{c.description}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4 text-success" /> Community rules</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>Be kind. Everyone is learning.</li>
              <li>Share real experience; don&apos;t invent results.</li>
              <li>No leaked or live exam questions, no cheating or score-selling offers.</li>
              <li>No phone numbers or private contact details.</li>
            </ul>
          </div>
          <Link href="/dashboard/ai-tutor/speak" className="block rounded-2xl bg-gradient-to-br from-slate-900 to-fuchsia-900 p-5 text-white transition hover:opacity-95">
            <AudioLines className="size-5" />
            <p className="mt-2 font-semibold">No speaking partner yet?</p>
            <p className="mt-1 text-sm text-white/75">Practise out loud with Atlas Speak — seven personalities, real voices.</p>
          </Link>
        </aside>
      </div>
    </div>
  );
}
