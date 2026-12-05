import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { requireViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { NotificationList, type NotificationRow } from "@/components/notifications/notification-list";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({ searchParams }: PageProps<"/dashboard/notifications">) {
  const sp = await searchParams;
  const filter = sp.filter === "unread" ? "unread" : "all";
  const viewer = await requireViewer();
  const supabase = await createClient();
  let q = supabase.from("notifications").select("id, type, title, body, href, read_at, created_at").eq("user_id", viewer.user.id);
  if (filter === "unread") q = q.is("read_at", null);
  const { data } = await q.order("created_at", { ascending: false }).limit(100);
  const items = (data ?? []) as NotificationRow[];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        title="Notifications"
        description="Evaluation results, study-plan updates, achievements and announcements."
        actions={<Link href="/dashboard/settings#notifications" className="text-sm text-primary hover:underline">Notification settings</Link>}
      />
      <nav className="flex gap-1" aria-label="Filter notifications">
        {(["all", "unread"] as const).map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/dashboard/notifications" : "/dashboard/notifications?filter=unread"}
            aria-current={filter === f ? "page" : undefined}
            className={cn("rounded-lg px-3 py-1.5 text-sm capitalize", filter === f ? "bg-primary-soft font-medium text-primary" : "text-muted-foreground hover:bg-muted")}
          >
            {f}
          </Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <EmptyState icon={Bell} title={filter === "unread" ? "No unread notifications" : "No notifications yet"} description="We'll let you know when an evaluation is ready, your plan changes or you unlock an achievement." />
      ) : (
        <NotificationList key={filter} items={items} />
      )}
    </div>
  );
}
