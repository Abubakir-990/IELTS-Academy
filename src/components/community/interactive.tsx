"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Flag, Heart, Link2, MoreHorizontal, Pencil, Send, Trash2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";
import { Alert } from "@/components/ui/misc";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/overlays";
import { COMMUNITY_CATEGORIES, type CommunityCategory } from "@/config/community";
import { BAND_OPTIONS } from "@/lib/validations/auth";
import { addComment, createPost, deleteComment, deletePost, reportContent, toggleReaction, updatePost } from "@/features/community/actions";
import type { PostInput } from "@/lib/validations/community";
import { CATEGORY_ICONS } from "@/components/community/icons";
import { cn } from "@/lib/utils/cn";

/* ------------------------------------------------------------------ like */
export function LikeButton({ postId, initialLiked, initialCount, disabled }: { postId: string; initialLiked: boolean; initialCount: number; disabled?: boolean }) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={disabled || pending}
      aria-pressed={liked}
      onClick={() => {
        const next = !liked;
        setLiked(next);
        setCount((c) => c + (next ? 1 : -1));
        start(async () => {
          const res = await toggleReaction(postId);
          if (res.error || res.liked !== next) {
            setLiked(res.liked ?? !next);
            setCount((c) => c + ((res.liked ?? !next) === next ? 0 : next ? -1 : 1));
            if (res.error) toast.error(res.error);
          }
        });
      }}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition disabled:opacity-60",
        liked ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300" : "border-border hover:border-rose-300 hover:text-rose-600",
      )}
    >
      <Heart className={cn("size-4 transition", liked && "scale-110 fill-current")} />
      Helpful · {count}
    </button>
  );
}

/* -------------------------------------------------------------- composer */
type FormValues = { category: CommunityCategory; title: string; body: string; resultBand: string; resultTrack: string; resultMonth: string; skill: string };

export function PostComposer({ postId, initial }: { postId?: string; initial?: Partial<FormValues> }) {
  const [v, setV] = useState<FormValues>({
    category: initial?.category ?? "exam_story",
    title: initial?.title ?? "",
    body: initial?.body ?? "",
    resultBand: initial?.resultBand ?? "",
    resultTrack: initial?.resultTrack ?? "",
    resultMonth: initial?.resultMonth ?? "",
    skill: initial?.skill ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, start] = useTransition();
  const set = <K extends keyof FormValues>(k: K, val: FormValues[K]) => setV((s) => ({ ...s, [k]: val }));
  const showResult = v.category === "exam_story" || Boolean(v.resultBand);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setFormError(undefined);
    const payload: PostInput = { ...v };
    start(async () => {
      const res = postId ? await updatePost(postId, payload) : await createPost(payload);
      if (res?.fieldErrors) setErrors(res.fieldErrors);
      if (res?.error) setFormError(res.error);
    });
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {formError && <Alert variant="danger">{formError}</Alert>}
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">What are you sharing?</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {COMMUNITY_CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICONS[c.icon]!;
            const active = v.category === c.id;
            return (
              <label
                key={c.id}
                className={cn(
                  "relative flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  active ? "border-primary bg-primary-soft/50" : "border-border hover:border-foreground/30",
                )}
              >
                <input type="radio" name="category" value={c.id} checked={active} onChange={() => set("category", c.id)} className="sr-only" />
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white", c.tone)}>
                  <Icon className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{c.label}</span>
                  <span className="block text-xs text-muted-foreground">{c.description}</span>
                </span>
              </label>
            );
          })}
        </div>
        {errors.category && <p className="text-[13px] text-danger">{errors.category}</p>}
      </fieldset>

      <Field label="Title" htmlFor="title" error={errors.title} hint={v.category === "exam_story" ? "e.g. “Got 7.5 in Tashkent — what helped me in Speaking”" : undefined}>
        <Input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={140} aria-invalid={!!errors.title} />
      </Field>

      <Field label="Your story" htmlFor="body" error={errors.body} hint={`${v.body.trim().length}/6000 · Be specific: what you did, what worked, what you'd do differently.`}>
        <Textarea id="body" rows={10} value={v.body} onChange={(e) => set("body", e.target.value)} maxLength={6000} aria-invalid={!!errors.body} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Skill (optional)" htmlFor="skill" error={errors.skill}>
          <NativeSelect id="skill" value={v.skill} onChange={(e) => set("skill", e.target.value)}>
            <option value="">Any / general</option>
            <option value="listening">Listening</option>
            <option value="reading">Reading</option>
            <option value="writing">Writing</option>
            <option value="speaking">Speaking</option>
          </NativeSelect>
        </Field>
      </div>

      {showResult && (
        <fieldset className="rounded-2xl border border-amber-300/60 bg-amber-50/60 p-4 dark:border-amber-500/30 dark:bg-amber-500/5">
          <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold"><Trophy className="size-4 text-amber-500" /> Your real IELTS result (optional)</legend>
          <p className="mb-3 text-xs text-muted-foreground">Only share a result you actually received. It shows as a badge on your post.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Overall band" htmlFor="resultBand" error={errors.resultBand}>
              <NativeSelect id="resultBand" value={v.resultBand} onChange={(e) => set("resultBand", e.target.value)}>
                <option value="">—</option>
                {BAND_OPTIONS.map((b) => (
                  <option key={b} value={b}>{b.toFixed(1)}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Module" htmlFor="resultTrack" error={errors.resultTrack}>
              <NativeSelect id="resultTrack" value={v.resultTrack} onChange={(e) => set("resultTrack", e.target.value)}>
                <option value="">—</option>
                <option value="academic">Academic</option>
                <option value="general">General Training</option>
              </NativeSelect>
            </Field>
            <Field label="Test month" htmlFor="resultMonth" error={errors.resultMonth}>
              <Input id="resultMonth" type="month" value={v.resultMonth} onChange={(e) => set("resultMonth", e.target.value)} />
            </Field>
          </div>
        </fieldset>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">Be kind and helpful. No real exam questions, cheating offers or personal contact details.</p>
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link href={postId ? `/dashboard/community/${postId}` : "/dashboard/community"}>Cancel</Link></Button>
          <Button type="submit" loading={pending}>{postId ? "Save changes" : "Publish"}</Button>
        </div>
      </div>
    </form>
  );
}

/* --------------------------------------------------------------- report */
function ReportDialog({ open, onOpenChange, target }: { open: boolean; onOpenChange: (o: boolean) => void; target: { postId?: string; commentId?: string } }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogTitle>Report this {target.postId ? "post" : "comment"}</DialogTitle>
        <DialogDescription>Moderators will review it. Several reports hide it automatically until reviewed.</DialogDescription>
        <Field label="What's wrong?" htmlFor="report-reason" error={error}>
          <Textarea id="report-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Spam, rude, shares real exam questions…" />
        </Field>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="danger"
            loading={pending}
            onClick={() =>
              start(async () => {
                const res = await reportContent(target, reason);
                if (res.fieldErrors?.reason) return setError(res.fieldErrors.reason);
                if (res.error) return void toast.error(res.error);
                toast.success("Thanks — a moderator will take a look.");
                setReason("");
                onOpenChange(false);
              })
            }
          >
            Send report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------------------------------------------- post menu */
export function PostMenu({ postId, isOwner }: { postId: string; isOwner: boolean }) {
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Post options" loading={pending}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => {
              void navigator.clipboard?.writeText(window.location.href.split("#")[0]!).then(() => toast.success("Link copied"));
            }}
          >
            <Link2 /> Copy link
          </DropdownMenuItem>
          {isOwner ? (
            <>
              <DropdownMenuItem onSelect={() => router.push(`/dashboard/community/${postId}/edit`)}><Pencil /> Edit</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-danger"
                onSelect={() => {
                  if (!window.confirm("Delete this post and its comments? This can't be undone.")) return;
                  start(async () => {
                    const res = await deletePost(postId);
                    if (res?.error) toast.error(res.error);
                  });
                }}
              >
                <Trash2 /> Delete
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem onSelect={() => setReporting(true)}><Flag /> Report</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ReportDialog open={reporting} onOpenChange={setReporting} target={{ postId }} />
    </>
  );
}

/* ------------------------------------------------------------- comments */
export function CommentForm({ postId }: { postId: string }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        start(async () => {
          const res = await addComment(postId, body);
          if (res.fieldErrors?.body) return setError(res.fieldErrors.body);
          if (res.error) return void toast.error(res.error);
          setBody("");
          router.refresh();
        });
      }}
      className="space-y-2"
    >
      <label htmlFor="comment" className="sr-only">Add a comment</label>
      <div className="flex items-end gap-2 rounded-2xl border border-input bg-background p-2 focus-within:ring-2 focus-within:ring-ring/40">
        <textarea
          id="comment"
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, 2000))}
          rows={2}
          placeholder="Add something helpful — your experience, a tip, a question…"
          className="min-h-12 flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] outline-none field-sizing-content placeholder:text-muted-foreground"
        />
        <Button type="submit" size="icon" disabled={!body.trim()} loading={pending} aria-label="Post comment"><Send /></Button>
      </div>
      {error && <p className="text-[13px] text-danger">{error}</p>}
    </form>
  );
}

export function CommentActions({ commentId, isOwner }: { commentId: string; isOwner: boolean }) {
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      {isOwner ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("Delete your comment?")) return;
            start(async () => {
              const res = await deleteComment(commentId);
              if (res.error) toast.error(res.error);
              else router.refresh();
            });
          }}
          className="text-xs text-muted-foreground hover:text-danger"
        >
          Delete
        </button>
      ) : (
        <button type="button" onClick={() => setReporting(true)} className="text-xs text-muted-foreground hover:text-foreground">
          Report
        </button>
      )}
      <ReportDialog open={reporting} onOpenChange={setReporting} target={{ commentId }} />
    </>
  );
}
