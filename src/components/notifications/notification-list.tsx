"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Award, Bell, CalendarCheck, CheckCheck, FileText, Flame, Megaphone, MessagesSquare, Sparkles, Trash2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteNotification, markNotificationsRead } from "@/features/notifications/actions";
import { formatRelative } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
}

const ICONS: Record<string, LucideIcon> = {
  daily_reminder: Bell,
  evaluation_completed: Sparkles,
  study_plan: CalendarCheck,
  new_test: FileText,
  achievement: Award,
  streak: Flame,
  announcement: Megaphone,
  community: MessagesSquare,
};

type Action = { kind: "read"; ids: string[] | "all" } | { kind: "delete"; id: string };

export function NotificationList({ items }: { items: NotificationRow[] }) {
  const [list, apply] = useOptimistic(items, (state, a: Action) => {
    if (a.kind === "delete") return state.filter((n) => n.id !== a.id);
    const now = new Date().toISOString();
    return state.map((n) => (a.ids === "all" || a.ids.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n));
  });
  const [, start] = useTransition();
  const unread = list.filter((n) => !n.read_at).length;

  const markRead = (target: string[] | "all") =>
    start(async () => {
      apply({ kind: "read", ids: target });
      const res = await markNotificationsRead(target);
      if (res.error) toast.error(res.error);
    });
  const remove = (id: string) =>
    start(async () => {
      apply({ kind: "delete", id });
      const res = await deleteNotification(id);
      if (res.error) toast.error(res.error);
    });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{unread ? `${unread} unread` : "You're all caught up"}</p>
        {unread > 0 && (
          <Button size="sm" variant="secondary" onClick={() => markRead("all")}><CheckCheck /> Mark all as read</Button>
        )}
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {list.map((n) => {
          const Icon = ICONS[n.type] ?? Bell;
          const content = (
            <>
              <p className={cn("text-sm", n.read_at ? "text-muted-foreground" : "font-medium")}>{n.title}</p>
              {n.body && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{n.body}</p>}
              <p className="mt-1 text-xs text-muted-foreground">{formatRelative(n.created_at)}</p>
            </>
          );
          return (
            <li key={n.id} className={cn("group flex gap-3 p-4", !n.read_at && "bg-primary-soft/30")}>
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", n.read_at ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary")}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                {n.href ? (
                  <Link href={n.href} onClick={() => !n.read_at && markRead([n.id])} className="block hover:text-primary">{content}</Link>
                ) : (
                  content
                )}
              </div>
              <div className="flex shrink-0 items-start gap-1">
                {!n.read_at && (
                  <button type="button" onClick={() => markRead([n.id])} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Mark "${n.title}" as read`}>
                    <CheckCheck className="size-4" />
                  </button>
                )}
                <button type="button" onClick={() => remove(n.id)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-danger" aria-label={`Delete "${n.title}"`}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
